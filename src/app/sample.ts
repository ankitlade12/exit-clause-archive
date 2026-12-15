/**
 * Sample data (spec addendum items 5 and 6): labelled epics in a project the judge picks, sealed sample clauses, and a
 * sample clock that plays the story a day or a week at a time. Every step records what it made as it goes, so a retried
 * job (async events deliver at least once) does nothing twice.
 */
import {
  ESCALATION_LABEL,
  SAMPLE_EPICS,
  SAMPLE_LABEL,
  SAMPLE_THROUGHPUT,
  STORY,
  STORY_DAYS,
  sampleConditions,
  sampleDueDate,
  type SampleEpic,
  type SampleEpicId,
  type StoryStep,
} from "../domain/sample";
import type { JiraReader } from "../jira/reader";
import { checkDays } from "./check";
import { sealClause } from "./seal";
import type { ClauseStore } from "./store";

export interface SampleState {
  readonly projectKey: string;
  /** The judge who loaded the data: Owner of the sample clauses, so they can answer the firings. */
  readonly owner: string;
  /** Real time of the load: sample day 0. */
  readonly loadedAt: string;
  /** The sample clock: days added to real time for clauses on sample epics. */
  readonly offsetDays: number;
  readonly epics: Readonly<Partial<Record<SampleEpicId, string>>>;
  /** Children created at load, per epic. */
  readonly children: Readonly<Partial<Record<SampleEpicId, readonly string[]>>>;
  readonly blockers: readonly string[];
  /** Children added by story steps, keyed `<step day>:<epic>`. */
  readonly added: Readonly<Record<string, readonly string[]>>;
  readonly resolved: readonly string[];
  readonly stepsDone: readonly number[];
  /** Issues already deleted by an interrupted removal. */
  readonly deleted: readonly string[];
}

export type SampleJobKind = "load" | "advance" | "remove";

export interface SampleJob {
  readonly running: SampleJobKind | null;
  /** Why the last job failed; null when it succeeded. */
  readonly error: string | null;
}

export interface SampleStore {
  loadSample(): Promise<SampleState | undefined>;
  saveSample(state: SampleState): Promise<void>;
  deleteSample(): Promise<void>;
  /** True when this call claimed the job slot: no job is running, or the running one started before `staleBefore`. */
  claimJob(kind: SampleJobKind, now: string, staleBefore: string): Promise<boolean>;
  finishJob(error: string | null): Promise<void>;
  job(): Promise<SampleJob>;
}

export interface NewIssue {
  readonly projectKey: string;
  readonly typeId: string;
  readonly summary: string;
  readonly labels: readonly string[];
  readonly parentKey?: string;
  readonly dueDate?: string;
}

/** The Jira writes the loader needs. The Forge adapter maps each to REST; tests use a simulated Jira. */
export interface SampleJira {
  issueTypes(projectKey: string): Promise<{ readonly epic: string; readonly child: string }>;
  /** Creates up to 50 issues. Jira can create some and refuse others: `keys` are those made, `problems` Jira's reasons. */
  createIssues(issues: readonly NewIssue[]): Promise<{ readonly keys: readonly string[]; readonly problems: readonly string[] }>;
  /** Idempotent: does nothing when the link exists. */
  linkBlocks(blockerKey: string, blockedKey: string): Promise<void>;
  dueDate(key: string): Promise<string | null>;
  setDueDate(key: string, date: string): Promise<void>;
  resolve(key: string): Promise<void>;
  /** Treats an issue that is already gone as deleted. */
  deleteIssue(key: string): Promise<void>;
  /** An exact, fresh count: search results can lag behind writes. */
  count(jql: string): Promise<number>;
}

export interface SampleDeps {
  readonly store: ClauseStore;
  readonly samples: SampleStore;
  readonly jira: SampleJira;
  /** Readers for the current sample state; called after each change to it. */
  readonly readerFor: () => Promise<(epicKey: string) => JiraReader>;
  readonly realNow: () => Date;
  readonly pause: (ms: number) => Promise<void>;
  /** Posts the epic comments a clause owes. */
  readonly notify: (clauseId: string) => Promise<void>;
}

/** A rule of the sample flow was broken; the message is for the judge. */
export class SampleError extends Error {
  override readonly name = "SampleError";
}

const DAY_MS = 86_400_000;
const BATCH = 50;
/** How long to wait for Jira's search to show the issues just written (spec addendum item 6). */
const INDEX_WAIT_MS = 30_000;
const INDEX_POLL_MS = 2_000;

export function sampleEpicOf(state: SampleState | undefined, epicKey: string): SampleEpic | undefined {
  const id = (Object.keys(state?.epics ?? {}) as SampleEpicId[]).find((k) => state?.epics[k] === epicKey);
  return SAMPLE_EPICS.find((e) => e.id === id);
}

/** Each epic's clock: real time, or the sample clock for a sample epic. */
export function sampleNowFor(state: SampleState | undefined, realNow: Date): (epicKey: string) => Date {
  return (epicKey) =>
    state !== undefined && sampleEpicOf(state, epicKey) !== undefined ? new Date(realNow.getTime() + state.offsetDays * DAY_MS) : realNow;
}

/** Reads a sample epic as its checks must: with the stored throughput history (ADR 0004) and the story's team. */
export function sampleReaderFor(
  state: SampleState | undefined,
  readerWith: (options: { throughput?: readonly number[] }) => JiraReader,
): (epicKey: string) => JiraReader {
  return (epicKey) => {
    const sample = sampleEpicOf(state, epicKey);
    if (sample === undefined) return readerWith({});
    const reader = readerWith({ throughput: SAMPLE_THROUGHPUT });
    return { ...reader, epic: async (key) => ({ ...(await reader.epic(key)), team: sample.team }) };
  };
}

export interface SampleSummary {
  readonly projectKey: string;
  /** Days the sample clock is ahead of real time. */
  readonly day: number;
  /** Today's date on the sample clock. */
  readonly date: string;
  /** The story has played all its weeks; the clock stops. */
  readonly complete: boolean;
  readonly epics: ReadonlyArray<{ readonly id: SampleEpicId; readonly summary: string; readonly key: string; readonly team: string; readonly sealedByLoader: boolean; readonly hasClause: boolean }>;
}

/** `sealed` holds the epic keys that have a clause now, so the page can tell a judge whose clause is already written. */
export function sampleSummary(state: SampleState, realNow: Date, sealed: ReadonlySet<string>): SampleSummary {
  return {
    projectKey: state.projectKey,
    day: state.offsetDays,
    date: new Date(realNow.getTime() + state.offsetDays * DAY_MS).toISOString().slice(0, 10),
    complete: state.offsetDays >= STORY_DAYS,
    epics: SAMPLE_EPICS.flatMap((e) => {
      const key = state.epics[e.id];
      return key === undefined ? [] : [{ id: e.id, summary: e.summary, key, team: e.team, sealedByLoader: e.sealed, hasClause: sealed.has(key) }];
    }),
  };
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));
}

const quote = (value: string) => `"${value}"`;

/** Create a batch, record whatever Jira made before anything else, then refuse to go on if it made less than asked. */
async function create(jira: SampleJira, batch: readonly NewIssue[], record: (keys: readonly string[]) => Promise<void>): Promise<readonly string[]> {
  const { keys, problems } = await jira.createIssues(batch);
  if (keys.length > 0) await record(keys);
  if (keys.length < batch.length) {
    throw new SampleError(`Jira created ${keys.length} of ${batch.length} sample issues: ${problems.join(" ") || "it gave no reason"}`);
  }
  return keys;
}

export async function loadSample(deps: SampleDeps, request: { projectKey: string; owner: string }): Promise<void> {
  const { jira, samples } = deps;
  const existing = await samples.loadSample();
  if (existing !== undefined && existing.projectKey !== request.projectKey) {
    throw new SampleError(`Sample data is already loaded in ${existing.projectKey}; remove it first`);
  }
  let state: SampleState = existing ?? {
    projectKey: request.projectKey,
    owner: request.owner,
    loadedAt: deps.realNow().toISOString(),
    offsetDays: 0,
    epics: {},
    children: {},
    blockers: [],
    added: {},
    resolved: [],
    stepsDone: [],
    deleted: [],
  };
  const save = async (next: SampleState) => {
    state = next;
    await samples.saveSample(next);
  };
  await save(state);
  const { projectKey } = state;
  const loadDay = state.loadedAt.slice(0, 10);
  const types = await jira.issueTypes(projectKey);

  for (const epic of SAMPLE_EPICS) {
    let epicKey = state.epics[epic.id];
    if (epicKey === undefined) {
      const newEpic = { projectKey, typeId: types.epic, summary: `${epic.summary} (sample)`, labels: [SAMPLE_LABEL], dueDate: sampleDueDate(loadDay) };
      const [created] = await create(jira, [newEpic], (keys) => save({ ...state, epics: { ...state.epics, [epic.id]: keys[0] } }));
      if (created === undefined) throw new Error(`Jira created no epic for ${epic.summary}`);
      epicKey = created;
    }
    const have = state.children[epic.id] ?? [];
    const missing = Array.from({ length: Math.max(0, epic.children - have.length) }, (_, i): NewIssue => {
      const n = have.length + i;
      return {
        projectKey,
        typeId: types.child,
        parentKey: epicKey,
        summary: `${epic.summary}: item ${n + 1} (sample)`,
        labels: n < epic.escalated ? [SAMPLE_LABEL, ESCALATION_LABEL] : [SAMPLE_LABEL],
      };
    });
    for (const batch of chunks(missing, BATCH)) {
      await create(jira, batch, (keys) => save({ ...state, children: { ...state.children, [epic.id]: [...(state.children[epic.id] ?? []), ...keys] } }));
    }
    const blockersMissing = epic.openBlockers - state.blockers.length;
    if (blockersMissing > 0) {
      const blocker = { projectKey, typeId: types.child, summary: "Vendor contract signature (sample blocker)", labels: [SAMPLE_LABEL] };
      await create(jira, Array.from({ length: blockersMissing }, () => blocker), (keys) => save({ ...state, blockers: [...state.blockers, ...keys] }));
    }
    if (epic.openBlockers > 0) for (const blocker of state.blockers) await jira.linkBlocks(blocker, epicKey);
  }

  await waitForIndex(deps, state, 0);
  const readerFor = await deps.readerFor();
  const now = deps.realNow();
  for (const epic of SAMPLE_EPICS.filter((e) => e.sealed)) {
    const epicKey = state.epics[epic.id];
    if (epicKey === undefined || (await deps.store.clauseIds(epicKey)).length > 0) continue;
    const conditions = sampleConditions(epic.id, loadDay, projectKey);
    await deps.store.saveDraft(epicKey, conditions, state.owner, now.toISOString());
    const reader = readerFor(epicKey);
    const sealed = await sealClause(
      { store: deps.store, reader, userReader: reader },
      { epicKey, seen: conditions, by: state.owner, realNow: now, clauseNow: sampleNowFor(state, now)(epicKey) },
    );
    if (!sealed.ok) throw new SampleError(`The ${epic.summary} sample clause could not be sealed: ${sealed.problems.join("; ")}`);
  }
}

/** Move the sample clock forward by up to `days`, playing each story step on its day and checking every sample clause each day. */
export async function advanceSample(deps: SampleDeps, days: number): Promise<void> {
  let state = await deps.samples.loadSample();
  if (state === undefined) throw new SampleError("No sample data is loaded");
  if (state.offsetDays >= STORY_DAYS) throw new SampleError("The sample story is complete");
  const target = Math.min(state.offsetDays + days, STORY_DAYS);

  for (let first = state.offsetDays + 1; first <= target; ) {
    const nextStep = STORY.find((s) => s.day > first && s.day <= target)?.day;
    const last = nextStep === undefined ? target : nextStep - 1;
    const step = STORY.find((s) => s.day === first);
    if (step !== undefined && !state.stepsDone.includes(step.day)) state = await playStep(deps, state, step);

    // Nothing in Jira changes between story steps, so one measurement serves every day up to the next step.
    const realNow = deps.realNow();
    const dates = Array.from({ length: last - first + 1 }, (_, i) => new Date(realNow.getTime() + (first + i) * DAY_MS));
    const readerFor = await deps.readerFor();
    for (const epicKey of Object.values(state.epics)) {
      const clauseId = (await deps.store.clauseIds(epicKey)).at(-1);
      if (clauseId === undefined) continue;
      await checkDays({ store: deps.store, readerFor }, clauseId, dates);
      await deps.notify(clauseId);
    }
    state = { ...state, offsetDays: last };
    await deps.samples.saveSample(state);
    first = last + 1;
  }
}

async function playStep(deps: SampleDeps, start: SampleState, step: StoryStep): Promise<SampleState> {
  const { jira, samples } = deps;
  let state = start;
  const save = async (next: SampleState) => {
    state = next;
    await samples.saveSample(next);
  };
  const loadDay = state.loadedAt.slice(0, 10);
  const epicKey = (id: SampleEpicId) => {
    const key = state.epics[id];
    if (key === undefined) throw new SampleError("The sample epics are incomplete; remove the sample data and load it again");
    return key;
  };
  const { child } = await jira.issueTypes(state.projectKey);

  for (const add of step.addChildren) {
    const slot = `${step.day}:${add.epic}`;
    const have = state.added[slot] ?? [];
    const summary = SAMPLE_EPICS.find((e) => e.id === add.epic)?.summary ?? add.epic;
    const missing = Array.from({ length: Math.max(0, add.count - have.length) }, (_, i): NewIssue => ({
      projectKey: state.projectKey,
      typeId: child,
      parentKey: epicKey(add.epic),
      summary: `${summary}: added on sample day ${step.day}, item ${have.length + i + 1} (sample)`,
      labels: [SAMPLE_LABEL],
    }));
    for (const batch of chunks(missing, BATCH)) {
      await create(jira, batch, (keys) => save({ ...state, added: { ...state.added, [slot]: [...(state.added[slot] ?? []), ...keys] } }));
    }
  }

  // Each move sets a known date, so a retried step skips the moves already made instead of moving the date back.
  for (const move of step.moveDueDate) {
    const key = epicKey(move.epic);
    const current = await jira.dueDate(key);
    const made = [...Array(10).keys()].reverse().find((k) => sampleDueDate(loadDay, k) === current) ?? -1;
    if (made < move.move) await jira.setDueDate(key, sampleDueDate(loadDay, move.move));
  }

  for (const resolve of step.resolve) {
    const open = (state.children[resolve.epic] ?? []).filter((k) => !state.resolved.includes(k));
    const resolvedHere = (state.children[resolve.epic] ?? []).filter((k) => state.resolved.includes(k)).length;
    for (const key of open.slice(0, Math.max(0, resolve.count - resolvedHere))) {
      await jira.resolve(key);
      await save({ ...state, resolved: [...state.resolved, key] });
    }
  }

  await waitForIndex(deps, state, step.day);
  await save({ ...state, stepsDone: [...state.stepsDone, step.day] });
  return state;
}

/** Wait, at most 30 s, until Jira's search shows each sample epic's children as the story expects after `day`. */
async function waitForIndex(deps: SampleDeps, state: SampleState, day: number): Promise<void> {
  const expected = SAMPLE_EPICS.flatMap((epic) => {
    const key = state.epics[epic.id];
    if (key === undefined) return [];
    const played = STORY.filter((s) => s.day <= day);
    const children = epic.children + played.flatMap((s) => s.addChildren).filter((a) => a.epic === epic.id).reduce((n, a) => n + a.count, 0);
    const resolved = played.flatMap((s) => s.resolve).filter((r) => r.epic === epic.id).reduce((n, r) => n + r.count, 0);
    return [
      { jql: `parent = ${quote(key)}`, count: children },
      { jql: `parent = ${quote(key)} AND statusCategory != Done`, count: children - resolved },
    ];
  });
  expected.push({ jql: `project = ${quote(state.projectKey)} AND labels = ${quote(ESCALATION_LABEL)}`, count: 1 });
  for (let waited = 0; ; waited += INDEX_POLL_MS) {
    const counts = await Promise.all(expected.map((e) => deps.jira.count(e.jql)));
    if (counts.every((n, i) => n === expected[i]?.count)) return;
    if (waited >= INDEX_WAIT_MS) {
      console.warn(`Jira search still differs from the sample story after ${INDEX_WAIT_MS / 1000} s`, expected, counts);
      return;
    }
    await deps.pause(INDEX_POLL_MS);
  }
}

/** Permanently delete every issue the loader made, then the sample clauses' rows and the sample state. */
export async function removeSample(deps: SampleDeps): Promise<void> {
  let state = await deps.samples.loadSample();
  if (state === undefined) return;
  const epics = Object.values(state.epics);
  // Children before epics, so an interrupted removal never leaves orphaned children behind a deleted epic.
  const keys = [...Object.values(state.added).flat(), ...Object.values(state.children).flat(), ...state.blockers, ...epics];
  for (const key of keys.filter((k) => !state?.deleted.includes(k))) {
    await deps.jira.deleteIssue(key);
    state = { ...state, deleted: [...state.deleted, key] };
    await deps.samples.saveSample(state);
  }
  for (const epicKey of epics) await deps.store.purgeEpic(epicKey);
  await deps.samples.deleteSample();
}
