import { Queue } from "@forge/events";
import Resolver from "@forge/resolver";
import { amendClause, answerClause, type ActionResult } from "./app/actions";
import { clauseForAgent, epicForProposal, firingEvidence, overdueForAgent, proposeConditions, type AgentClause, type AgentContext, type FiringEvidence, type ProposeResult } from "./app/agent";
import { checkAll, checkClause } from "./app/check";
import { loadLedger } from "./app/ledger";
import { sendNotices } from "./app/notices";
import { epicOverdue, loadOverdue } from "./app/overdue";
import {
  advanceSample,
  loadSample,
  removeSample,
  sampleEpicOf,
  sampleNowFor,
  sampleReaderFor,
  sampleSummary,
  SampleError,
  type SampleDeps,
  type SampleJobKind,
  type SampleState,
} from "./app/sample";
import { sealClause } from "./app/seal";
import { clauseView, type PanelState } from "./app/view";
import { markIgnored, type AnswerKind } from "./domain/clause";
import type { Condition } from "./domain/condition";
import { restoreClause } from "./domain/history";
import { parseConditions } from "./domain/parse";
import { commentAsApp, jiraAs } from "./jira/forge";
import { jiraReader, type JiraReader } from "./jira/reader";
import { sampleJira } from "./jira/sampleJira";
import { sqlClauseStore as store } from "./store/clauses";
import { sqlSampleStore as samples } from "./store/samples";

interface IssueContext {
  readonly accountId: string;
  readonly extension: { readonly issue: { readonly key: string } };
}

interface Clocks {
  readonly sample: SampleState | undefined;
  /** Each epic's own clock: the sample clock for sample epics, real time otherwise. */
  readonly nowFor: (epicKey: string) => Date;
  /** Reads an epic as the app; a sample epic with the stored throughput and the story's team. */
  readonly readerFor: (epicKey: string) => JiraReader;
}

/** Read once per invocation: the sample state decides which epics run on the sample clock. */
async function clocks(): Promise<Clocks> {
  const sample = await samples.loadSample();
  return { sample, nowFor: sampleNowFor(sample, new Date()), readerFor: sampleReaderFor(sample, (options) => jiraReader(jiraAs("app"), options)) };
}

async function panelState(epicKey: string, viewer: string, { sample, nowFor }: Clocks): Promise<PanelState> {
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  const now = nowFor(epicKey);
  const clause = history === undefined ? null : clauseView(history, now, viewer);
  const sampleDay = sample !== undefined && sampleEpicOf(sample, epicKey) !== undefined ? { day: sample.offsetDays, date: now.toISOString().slice(0, 10) } : null;
  const watched = clause !== null && clause.status !== "stopped";
  return {
    epicKey,
    clause,
    draft: await store.loadDraft(epicKey),
    sample: sampleDay,
    // Read as the viewer, who can see this epic; sample epics run on the sample clock, so their real due dates say nothing.
    overdue: watched || sampleDay !== null ? null : await epicOverdue(jiraAs("user"), epicKey, now),
  };
}

/** Post the epic comments the clause owes. The action that called this has already been stored, so a failure here only logs. */
async function notify(clauseId: string | undefined, nowFor: (epicKey: string) => Date): Promise<void> {
  if (clauseId === undefined) return;
  try {
    const history = await store.loadHistory(clauseId);
    if (history === undefined) return;
    const clause = restoreClause(history);
    await sendNotices({ store, post: commentAsApp(), realNow: new Date() }, clauseId, markIgnored(clause, nowFor(clause.epicKey).toISOString()));
  } catch (error) {
    console.error(`Notices for ${clauseId} failed; the next check retries them`, error);
  }
}

const latestClauseId = async (epicKey: string) => (await store.clauseIds(epicKey)).at(-1);

/** A look-again level arrives in the form's shape, like a draft condition, and goes through the same parser. */
function lookAgainLevel(input: unknown): { level?: Condition; problems: string[] } {
  if (input === undefined || input === null) return { problems: [] };
  const { conditions, problems } = parseConditions([input]);
  const level = conditions[0];
  return { ...(level === undefined ? {} : { level }), problems: problems.map((p) => p.replace(/^Condition 1: /, "Look-again level: ")) };
}

const ANSWER_KINDS: readonly AnswerKind[] = ["continue", "change", "stop"];

const resolver = new Resolver();

resolver.define("getPanel", async ({ context }) => {
  const { accountId, extension } = context as IssueContext;
  return panelState(extension.issue.key, accountId, await clocks());
});

/** Saves the whole draft, or returns the reasons it cannot be saved. The same rules apply to the Rovo action. */
resolver.define("saveDraft", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const input = (payload as { conditions?: unknown }).conditions;
  const parsed = parseConditions(Array.isArray(input) ? input : []);
  if (parsed.problems.length > 0) return { ok: false, problems: parsed.problems };
  // A custom query must run as the person who writes it, so the app's wider view cannot count issues they cannot see.
  const asUser = jiraReader(jiraAs("user"));
  const refused = await Promise.all(
    parsed.conditions.filter((c) => c.type === "customCount").map((c) => asUser.measure(extension.issue.key, c, new Date())),
  );
  const problems = refused.flatMap((m) => (m.ok ? [] : [`Your query does not run as you: ${m.reason}`]));
  if (problems.length > 0) return { ok: false, problems };
  await store.saveDraft(extension.issue.key, parsed.conditions, accountId, new Date().toISOString());
  return { ok: true, draft: parsed.conditions };
});

resolver.define("seal", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const seen = (payload as { conditions?: unknown }).conditions;
  const clock = await clocks();
  const result = await sealClause(
    { store, reader: clock.readerFor(epicKey), userReader: jiraReader(jiraAs("user")) },
    { epicKey, seen: Array.isArray(seen) ? (seen as Condition[]) : [], by: accountId, realNow: new Date(), clauseNow: clock.nowFor(epicKey) },
  );
  if (!result.ok) return result;
  await notify(result.clauseId, clock.nowFor);
  return { ok: true, panel: await panelState(epicKey, accountId, clock) };
});

resolver.define("checkNow", async ({ context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const clock = await clocks();
  const clauseId = await latestClauseId(epicKey);
  if (clauseId !== undefined) await checkClause({ store, readerFor: clock.readerFor }, clauseId, clock.nowFor(epicKey));
  await notify(clauseId, clock.nowFor);
  return panelState(epicKey, accountId, clock);
});

resolver.define("answer", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const input = payload as { firingId?: unknown; kind?: unknown; reason?: unknown; lookAgainAt?: unknown };
  const kind = ANSWER_KINDS.find((k) => k === input.kind);
  if (kind === undefined) return { ok: false, problems: ["Choose continue, change or stop"] };
  const { level, problems } = lookAgainLevel(input.lookAgainAt);
  if (problems.length > 0) return { ok: false, problems };
  const clock = await clocks();
  const result: ActionResult = await answerClause(store, epicKey, {
    firingId: String(input.firingId ?? ""),
    kind,
    reason: String(input.reason ?? ""),
    ...(level === undefined ? {} : { lookAgainAt: level }),
    by: accountId,
    now: clock.nowFor(epicKey),
  });
  if (!result.ok) return result;
  await notify(result.clauseId, clock.nowFor);
  return { ok: true, panel: await panelState(epicKey, accountId, clock) };
});

resolver.define("amend", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const input = payload as { conditions?: unknown; reason?: unknown };
  const parsed = parseConditions(Array.isArray(input.conditions) ? input.conditions : []);
  if (parsed.problems.length > 0) return { ok: false, problems: parsed.problems };
  const clock = await clocks();
  const result = await amendClause(store, epicKey, { conditions: parsed.conditions, reason: String(input.reason ?? ""), by: accountId, now: clock.nowFor(epicKey) });
  return result.ok ? { ok: true, panel: await panelState(epicKey, accountId, clock) } : result;
});

/** The ledger page: counts over every clause, each judged on its own clock. */
resolver.define("getLedger", async () => loadLedger(store, (await clocks()).nowFor));

/** Searched as the viewer, so the list holds only epics they may browse. */
resolver.define("getOverdue", async () => loadOverdue(store, jiraAs("user"), new Date()));

resolver.define("getSample", async () => {
  const [sample, job] = await Promise.all([samples.loadSample(), samples.job()]);
  if (sample === undefined) return { sample: null, job };
  const keys = Object.values(sample.epics);
  const hasClause = await Promise.all(keys.map(async (key) => (await store.clauseIds(key)).length > 0));
  return { sample: sampleSummary(sample, new Date(), new Set(keys.filter((_, i) => hasClause[i]))), job };
});

/** Software projects the judge can see, to load the sample into. */
resolver.define("listProjects", async () => {
  const { status, body } = await jiraAs("user")({ op: "projects" });
  const values = status === 200 ? ((body as { values?: Array<{ key: string; name: string }> }).values ?? []) : [];
  return { projects: values.map((p) => ({ key: p.key, name: p.name })) };
});

/** A sample job outlives the 25 s a resolver has, so it runs in an async consumer while the page polls. */
const STALE_JOB_MS = 16 * 60_000;
const sampleJobs = new Queue({ key: "sample-jobs" });

resolver.define("startSample", async ({ payload, context }) => {
  const { accountId } = context as { accountId: string };
  const input = payload as { kind?: unknown; projectKey?: unknown; days?: unknown };
  const kind = (["load", "advance", "remove"] as const).find((k) => k === input.kind);
  if (kind === undefined) return { ok: false, problems: ["Unknown sample action"] };
  const projectKey = String(input.projectKey ?? "");
  if (kind === "load" && projectKey === "") return { ok: false, problems: ["Choose a project to load the sample data into"] };
  const now = new Date();
  if (!(await samples.claimJob(kind, now.toISOString(), new Date(now.getTime() - STALE_JOB_MS).toISOString()))) {
    return { ok: false, problems: ["Another sample action is still running; wait for it to finish"] };
  }
  try {
    await sampleJobs.push({ body: { kind, projectKey, owner: accountId, days: input.days === 7 ? 7 : 1 } });
  } catch (error) {
    console.error("Queueing the sample job failed", error);
    await samples.finishJob("The sample action could not be started; try again");
    return { ok: false, problems: ["The sample action could not be started; try again"] };
  }
  return { ok: true };
});

export const handler = resolver.getDefinitions();
export { handler as resolver };

function sampleDeps(): SampleDeps {
  return {
    store,
    samples,
    jira: sampleJira(jiraAs("app")),
    readerFor: async () => (await clocks()).readerFor,
    realNow: () => new Date(),
    pause: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    notify: async (clauseId) => notify(clauseId, (await clocks()).nowFor),
  };
}

interface SampleJobBody {
  readonly kind: SampleJobKind;
  readonly projectKey: string;
  readonly owner: string;
  readonly days: number;
}

/**
 * The queue's consumer (async events v2: a plain function, not a resolver). Runs one sample job.
 * Failures are recorded for the page instead of rethrown, so the judge retries rather than the queue.
 */
export async function sampleWorker(event: { readonly body: SampleJobBody }): Promise<void> {
  const job = event.body;
  try {
    const deps = sampleDeps();
    if (job.kind === "load") await loadSample(deps, { projectKey: job.projectKey, owner: job.owner });
    else if (job.kind === "advance") await advanceSample(deps, job.days);
    else await removeSample(deps);
    await samples.finishJob(null);
  } catch (error) {
    console.error(`Sample ${job.kind} failed`, error);
    await samples.finishJob(error instanceof SampleError ? error.message : `The sample ${job.kind} stopped part-way; run it again to continue`);
  }
}

/** The daily scheduled trigger: check every open clause, each on its own clock. */
export async function dailyCheck(): Promise<void> {
  const clock = await clocks();
  const outcomes = await checkAll({ store, readerFor: clock.readerFor }, clock.nowFor);
  for (const outcome of outcomes) await notify(outcome.clauseId, clock.nowFor);
  console.log(`Daily check: ${outcomes.length} clauses checked, ${outcomes.flatMap((o) => o.fired).length} new firings`);
}

/** What a Rovo action receives: the model's inputs, plus a context the platform sets (trusted) with the issue in view. */
interface ActionPayload {
  readonly conditions?: unknown;
  readonly epicKey?: unknown;
  readonly firingId?: unknown;
  readonly context?: { readonly jira?: { readonly issueKey?: string } };
}
interface ActionContext {
  readonly principal?: { readonly accountId?: string };
}

async function agentContext(epicKey: string | undefined, context: ActionContext | undefined): Promise<AgentContext & { clock: Clocks }> {
  const clock = await clocks();
  return { epicKey, accountId: context?.principal?.accountId ?? "", now: epicKey === undefined ? new Date() : clock.nowFor(epicKey), clock };
}

/** Drafts on the epic the user names, or the one the chat was opened on; either way only an epic the user can see. */
export async function proposeConditionsAction(payload: ActionPayload, context?: ActionContext): Promise<ProposeResult> {
  const target = await epicForProposal(jiraAs("user"), payload.context?.jira?.issueKey, typeof payload.epicKey === "string" ? payload.epicKey : undefined);
  if (!target.ok) return { ok: false, problems: [target.problem] };
  const agent = await agentContext(target.epicKey, context);
  return proposeConditions({ store, reader: jiraReader(jiraAs("app")) }, agent, typeof payload.conditions === "string" ? payload.conditions : JSON.stringify(payload.conditions ?? null));
}

/** Searched as the user, like the Overdue epics tab. */
export async function findOverdueEpicsAction(): Promise<Awaited<ReturnType<typeof overdueForAgent>>> {
  return overdueForAgent(store, jiraAs("user"), new Date());
}

export async function getClauseAction(payload: ActionPayload, context?: ActionContext): Promise<AgentClause | { problem: string }> {
  const { epicKey, now } = await agentContext(payload.context?.jira?.issueKey, context);
  if (epicKey === undefined) return { problem: "No epic in context: open Rovo from the epic's Exit Clause panel" };
  return clauseForAgent(store, epicKey, now);
}

export async function getFiringEvidenceAction(payload: ActionPayload, context?: ActionContext): Promise<{ firings: FiringEvidence[] } | { problem: string }> {
  const { epicKey, now } = await agentContext(payload.context?.jira?.issueKey, context);
  if (epicKey === undefined) return { problem: "No epic in context: open Rovo from the epic's Exit Clause panel" };
  const firingId = typeof payload.firingId === "string" ? payload.firingId.trim() : undefined;
  return { firings: await firingEvidence(store, epicKey, firingId, now) };
}
