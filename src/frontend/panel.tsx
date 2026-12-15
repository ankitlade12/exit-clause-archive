import React, { useEffect, useRef, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  DatePicker,
  Heading,
  Inline,
  Label,
  LoadingButton,
  Lozenge,
  ProgressBar,
  RadioGroup,
  SectionMessage,
  Select,
  Stack,
  Text,
  TextArea,
  Textfield,
  User,
  xcss,
} from "@forge/react";
import { rovo } from "@forge/bridge";
import { call } from "./call";
import type { AmendmentView, ClauseView, ConditionView, FiringView, PanelState } from "../app/view";
import type { AnswerKind } from "../domain/clause";
import type { Condition, ConditionType } from "../domain/condition";
import { describeCondition } from "../domain/describe";

type SaveResult = { ok: true; draft: Condition[] } | { ok: false; problems: string[] };
type ActionResponse = { ok: true; panel: PanelState } | { ok: false; problems: string[] };
type Problems = { title: string; items: readonly string[] };

/** Keeps a lozenge at its full width beside wrapping text, so a narrow panel never truncates the state. */
const LOZENGE_SLOT = xcss({ minWidth: "max-content" });

const STATE: Record<ConditionView["state"], { label: string; appearance: "default" | "moved" | "removed" }> = {
  armed: { label: "Armed", appearance: "default" },
  near: { label: "Near", appearance: "moved" },
  fired: { label: "Fired", appearance: "removed" },
  unmeasured: { label: "Unmeasured", appearance: "default" },
};

/** Dates as the server and the epic comments write them: ISO days, and times in UTC, so any number can be checked by hand. */
const day = (iso: string) => iso.slice(0, 10);
const time = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const TYPE_OPTIONS: ReadonlyArray<{ label: string; value: ConditionType }> = [
  { label: "Scope growth: child items grow by more than a percentage", value: "scopeGrowth" },
  { label: "Forecast slip: the 85% finish date passes a date", value: "forecastSlip" },
  { label: "Date churn: the due date moves too many times", value: "dateChurn" },
  { label: "Blocker age: a blocking issue stays open too long", value: "blockerAge" },
  { label: "Custom count: a JQL query returns too many issues", value: "customCount" },
];

/** The plain inputs the shared parser accepts, so the form and the Rovo agent write conditions the same way. */
type ConditionInput = Record<string, string>;

function toInput(condition: Condition): ConditionInput {
  switch (condition.type) {
    case "scopeGrowth":
      return { id: condition.id, type: condition.type, percent: String(Math.round(condition.threshold * 100)) };
    case "forecastSlip":
      return { id: condition.id, type: condition.type, targetDate: condition.targetDate };
    case "dateChurn":
      return { id: condition.id, type: condition.type, count: String(condition.threshold) };
    case "blockerAge":
      return { id: condition.id, type: condition.type, days: String(condition.thresholdDays) };
    case "customCount":
      return { id: condition.id, type: condition.type, jql: condition.jql, count: String(condition.threshold) };
  }
}

function nextId(conditions: readonly Condition[]): string {
  const used = new Set(conditions.map((c) => c.id));
  for (let n = 1; ; n++) if (!used.has(`c${n}`)) return `c${n}`;
}

/** Text fields take `values` only as their starting text (defaultValue). UI Kit sends each keystroke through the app and back,
 * so a controlled value arriving late would erase what was typed since; `set` reports every change instead. */
function NewConditionFields({ type, values, set, prefix = "" }: { type: ConditionType; values: ConditionInput; set: (key: string, value: string) => void; prefix?: string }) {
  const number = (key: string, label: string) => (
    <Box>
      <Label labelFor={`${prefix}${key}`}>{label}</Label>
      <Textfield id={`${prefix}${key}`} type="number" defaultValue={values[key] ?? ""} onChange={(e) => set(key, e.target.value)} />
    </Box>
  );
  switch (type) {
    case "scopeGrowth":
      return number("percent", "Fires when child items grow by more than (%)");
    case "dateChurn":
      return number("count", "Fires when the due date has moved this many times");
    case "blockerAge":
      return number("days", "Fires when a blocking issue is open for more than (days)");
    case "customCount":
      return (
        <Stack space="space.100">
          <Box>
            <Label labelFor={`${prefix}jql`}>JQL query</Label>
            <Textfield id={`${prefix}jql`} defaultValue={values.jql ?? ""} onChange={(e) => set("jql", e.target.value)} />
          </Box>
          {number("count", "Fires when it returns this many issues or more")}
        </Stack>
      );
    case "forecastSlip":
      return (
        <Box>
          <Label labelFor={`${prefix}targetDate`}>Fires when the 85% forecast finish date passes</Label>
          <DatePicker id={`${prefix}targetDate`} value={values.targetDate ?? ""} onChange={(date: string) => set("targetDate", date)} />
        </Box>
      );
  }
}

function ProblemList({ problems }: { problems: Problems | undefined }) {
  if (problems === undefined || problems.items.length === 0) return null;
  return (
    <SectionMessage appearance="error" title={problems.title}>
      {problems.items.map((p) => (
        <Text key={p}>{p}</Text>
      ))}
    </SectionMessage>
  );
}

const AGENT = { type: "forge", agentName: "Exit Clause", agentKey: "exit-clause-agent" } as const;
type Note = { appearance: "information" | "warning"; text: string };
/** How long the panel watches for a draft Rovo saves, after opening the chat. */
const ROVO_WATCH_MS = 5 * 60_000;
const ROVO_POLL_MS = 4_000;

/** Rovo is not on every site (free developer sites have none), so its buttons show only where it is enabled. */
function useRovo(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    rovo
      .isEnabled()
      .then(setEnabled)
      .catch(() => setEnabled(false));
  }, []);
  return enabled;
}

function DraftEditor({ epicKey, initial, onSealed }: { epicKey: string; initial: readonly Condition[]; onSealed: (panel: PanelState) => void }) {
  const [draft, setDraft] = useState<readonly Condition[]>(initial);
  const rovoEnabled = useRovo();
  const [watchFrom, setWatchFrom] = useState<number | undefined>(undefined);
  const [rovoNote, setRovoNote] = useState<Note | undefined>(undefined);
  const shown = useRef(JSON.stringify(initial));
  shown.current = JSON.stringify(draft);
  // Bumped around every save from this panel, so a poll that overlaps one cannot put back the draft it replaced.
  const localWrites = useRef(0);

  // The agent saves its draft through an action the panel cannot hear, so the panel looks for it while the chat is open.
  useEffect(() => {
    if (watchFrom === undefined) return;
    const timer = setInterval(() => {
      if (Date.now() - watchFrom > ROVO_WATCH_MS) {
        clearInterval(timer);
        return;
      }
      const writes = localWrites.current;
      call<PanelState>("getPanel")
        .then((panel) => {
          if (localWrites.current !== writes || JSON.stringify(panel.draft) === shown.current) return;
          setDraft(panel.draft);
          setRovoNote({ appearance: "information", text: "Rovo saved a new draft. Review it below before sealing." });
        })
        .catch(() => undefined);
    }, ROVO_POLL_MS);
    return () => clearInterval(timer);
  }, [watchFrom]);

  const openRovo = async () => {
    try {
      await rovo.open({ ...AGENT, prompt: `Help me write an exit clause for ${epicKey}.` });
      setWatchFrom(Date.now());
    } catch {
      setRovoNote({ appearance: "warning", text: "Rovo did not open. Try again, or write the conditions here." });
    }
  };
  const [problems, setProblems] = useState<Problems | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [sealing, setSealing] = useState(false);
  const [type, setType] = useState<ConditionType>("scopeGrowth");
  const [values, setValues] = useState<ConditionInput>({});
  /** Bumped to clear the uncontrolled fields: a new key mounts them empty. */
  const [fieldsKey, setFieldsKey] = useState(0);
  const clearFields = () => {
    setValues({});
    setFieldsKey((k) => k + 1);
  };

  const save = async (conditions: ConditionInput[]): Promise<boolean> => {
    setSaving(true);
    localWrites.current += 1;
    try {
      const result = await call<SaveResult>("saveDraft", { conditions });
      if (!result.ok) {
        setProblems({ title: "Fix this before saving", items: result.problems });
        return false;
      }
      setDraft(result.draft);
      setProblems(undefined);
      return true;
    } catch {
      setProblems({ title: "Not saved", items: ["The draft was not saved. Check your connection and try again."] });
      return false;
    } finally {
      localWrites.current += 1;
      setSaving(false);
    }
  };

  const add = async () => {
    if (await save([...draft.map(toInput), { ...values, id: nextId(draft), type }])) clearFields();
  };

  const seal = async () => {
    setSealing(true);
    try {
      const result = await call<ActionResponse>("seal", { conditions: draft });
      if (result.ok) onSealed(result.panel);
      else setProblems({ title: "Not sealed yet", items: result.problems });
    } catch {
      setProblems({ title: "Not sealed yet", items: ["The seal did not go through. Check your connection and try again."] });
    } finally {
      setSealing(false);
    }
  };

  const busy = saving || sealing;
  return (
    <Stack space="space.200">
      {rovoNote !== undefined && (
        <SectionMessage appearance={rovoNote.appearance}>
          <Text>{rovoNote.text}</Text>
        </SectionMessage>
      )}
      {rovoEnabled && (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Button onClick={openRovo}>Write conditions with Rovo</Button>
          <Text size="small" color="color.text.subtle">
            Rovo drafts; you review and seal here.
          </Text>
        </Inline>
      )}
      {draft.length === 0 ? (
        <Text>No conditions yet. Add up to three below, for example: child items grow by more than 30%.</Text>
      ) : (
        <Stack space="space.100">
          {draft.map((condition) => (
            <Inline key={condition.id} space="space.100" alignBlock="center" spread="space-between">
              <Text>{describeCondition(condition)}</Text>
              <Button appearance="subtle" isDisabled={busy} onClick={() => save(draft.filter((c) => c.id !== condition.id).map(toInput))}>
                Remove
              </Button>
            </Inline>
          ))}
        </Stack>
      )}

      <ProblemList problems={problems} />

      {draft.length < 3 && (
        <Stack space="space.100">
          <Box>
            <Label labelFor="type">Add a condition</Label>
            <Select
              inputId="type"
              options={[...TYPE_OPTIONS]}
              value={TYPE_OPTIONS.find((o) => o.value === type)}
              onChange={(option: { value: ConditionType }) => {
                setType(option.value);
                clearFields();
              }}
            />
          </Box>
          <NewConditionFields key={fieldsKey} type={type} values={values} set={(key, value) => setValues((v) => ({ ...v, [key]: value }))} />
          <Inline>
            <LoadingButton isLoading={saving} isDisabled={sealing} onClick={add}>
              Add condition
            </LoadingButton>
          </Inline>
        </Stack>
      )}

      {draft.length > 0 && (
        <Stack space="space.100">
          <Text>
            Sealing records these conditions with the epic's child count and due date as they are now. You become the Owner: when a
            condition fires, you answer continue, change or stop within five working days.
          </Text>
          <Inline>
            <LoadingButton appearance="primary" isLoading={sealing} isDisabled={saving} onClick={seal}>
              Seal exit clause
            </LoadingButton>
          </Inline>
        </Stack>
      )}
    </Stack>
  );
}

function ConditionRow({ condition }: { condition: ConditionView }) {
  const state = STATE[condition.state];
  const progress = condition.progress === null ? null : Math.min(Math.max(condition.progress, 0), 1);
  return (
    <Stack space="space.075">
      <Inline space="space.100" alignBlock="start" spread="space-between">
        <Text weight="medium">{condition.description}</Text>
        <Box xcss={LOZENGE_SLOT}>
          <Lozenge appearance={state.appearance}>{state.label}</Lozenge>
        </Box>
      </Inline>
      {progress !== null && <ProgressBar value={progress} ariaLabel={`${Math.round(progress * 100)}% of the way to firing`} />}
      {condition.reading !== null && (
        <Text size="small" color="color.text.subtle">
          {condition.reading}
        </Text>
      )}
    </Stack>
  );
}

const KIND_OPTIONS = [
  { name: "kind", value: "continue", label: "Continue: keep going, and set the level at which to look again" },
  { name: "kind", value: "change", label: "Change: keep going with a changed plan, optionally at a new level" },
  { name: "kind", value: "stop", label: "Stop: stop this epic; the clause closes and its checks end" },
];
const KIND_LABEL: Record<AnswerKind, string> = { continue: "Continue", change: "Change", stop: "Stop" };
const ANSWER_KINDS: readonly AnswerKind[] = ["continue", "change", "stop"];

/** The Owner's answer, inline under the firing it answers: evidence stays in view while deciding. */
function ReviewForm({ epicKey, firing, condition, onAnswered, onCancel }: { epicKey: string; firing: FiringView; condition: Condition; onAnswered: (panel: PanelState) => void; onCancel: () => void }) {
  const rovoEnabled = useRovo();
  const [kind, setKind] = useState<AnswerKind | undefined>(undefined);
  const [reason, setReason] = useState("");
  const [values, setValues] = useState<ConditionInput>(() => toInput(condition));
  const [problems, setProblems] = useState<Problems | undefined>(undefined);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (kind === undefined) {
      setProblems({ title: "Not answered yet", items: ["Choose continue, change or stop"] });
      return;
    }
    // Continue always sets a new level; change sends one only when the Owner edited it.
    const levelEdited = JSON.stringify(values) !== JSON.stringify(toInput(condition));
    const sendLevel = kind === "continue" || (kind === "change" && levelEdited);
    setSending(true);
    try {
      const result = await call<ActionResponse>("answer", { firingId: firing.id, kind, reason, ...(sendLevel ? { lookAgainAt: values } : {}) });
      if (result.ok) onAnswered(result.panel);
      else setProblems({ title: "Not answered yet", items: result.problems });
    } catch {
      setProblems({ title: "Not answered yet", items: ["The answer was not recorded. Check your connection and try again."] });
    } finally {
      setSending(false);
    }
  };

  return (
    <Stack space="space.150">
      {rovoEnabled && (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Button
            onClick={() =>
              rovo
                .open({ ...AGENT, prompt: `Draft a review brief for firing ${firing.id} on ${epicKey}: ${firing.description}.` })
                .catch(() => setProblems({ title: "Rovo did not open", items: ["Try again, or answer from the evidence above."] }))
            }
          >
            Draft brief with Rovo
          </Button>
          <Text size="small" color="color.text.subtle">
            Rovo cites only the stored evidence; the decision is yours.
          </Text>
        </Inline>
      )}
      <RadioGroup name="kind" options={KIND_OPTIONS} value={kind ?? null} onChange={(e) => setKind(ANSWER_KINDS.find((k) => k === e.target.value))} />
      {kind !== undefined && kind !== "stop" && (
        <Stack space="space.050">
          <Text size="small" color="color.text.subtle">
            {kind === "continue" ? "Look again when the condition passes this level, beyond the value that fired:" : "Optionally, a new level at which to look again:"}
          </Text>
          <NewConditionFields type={condition.type} values={values} set={(key, value) => setValues((v) => ({ ...v, [key]: value }))} />
        </Stack>
      )}
      <Box>
        <Label labelFor="reason">Reason, posted on the epic</Label>
        <TextArea id="reason" defaultValue="" onChange={(e) => setReason(String(e.target.value ?? ""))} />
      </Box>
      <ProblemList problems={problems} />
      <Inline space="space.100">
        <LoadingButton appearance="primary" isLoading={sending} onClick={submit}>
          Record answer
        </LoadingButton>
        <Button appearance="subtle" isDisabled={sending} onClick={onCancel}>
          Cancel
        </Button>
      </Inline>
    </Stack>
  );
}

/** Open and ignored firings lead the panel: a fired condition is a decision waiting, and silence is never hidden. */
function FiringNotice({ firing, isOwner, onReview }: { firing: FiringView; isOwner: boolean; onReview: (() => void) | undefined }) {
  const ignored = firing.ignoredAt !== null;
  return (
    <Stack space="space.100">
      <SectionMessage appearance={ignored ? "error" : "warning"} title={`${ignored ? "Ignored" : "Fired"}: ${firing.description}`}>
        <Text>
          {ignored
            ? `Fired ${day(firing.firedAt)}. ${firing.reading}. No answer came by ${day(firing.answerBy)}, so it is recorded as ignored. An answer can still be given; it counts as late.`
            : `Fired ${day(firing.firedAt)}. ${firing.reading}. The Owner answers continue, change or stop by ${day(firing.answerBy)}; without an answer it is recorded as ignored.`}
        </Text>
      </SectionMessage>
      {isOwner && onReview !== undefined && (
        <Inline>
          <Button appearance="primary" onClick={onReview}>
            Review and answer
          </Button>
        </Inline>
      )}
    </Stack>
  );
}

/** Amending is open but never quiet: the change and its reason stay on the clause, and loosening is flagged. */
function AmendForm({ sealed, onAmended, onCancel }: { sealed: readonly Condition[]; onAmended: (panel: PanelState) => void; onCancel: () => void }) {
  const [values, setValues] = useState<Record<string, ConditionInput>>(() => Object.fromEntries(sealed.map((c) => [c.id, toInput(c)])));
  const [reason, setReason] = useState("");
  const [problems, setProblems] = useState<Problems | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const valuesOf = (c: Condition) => values[c.id] ?? toInput(c);

  const submit = async () => {
    setSaving(true);
    try {
      const result = await call<ActionResponse>("amend", { conditions: sealed.map(valuesOf), reason });
      if (result.ok) onAmended(result.panel);
      else setProblems({ title: "Not amended", items: result.problems });
    } catch {
      setProblems({ title: "Not amended", items: ["The amendment was not saved. Check your connection and try again."] });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack space="space.150">
      <Text>
        Change a level below. The change and your reason stay on the clause for good, and a change that makes a condition harder to
        fire is flagged as a moved goalpost.
      </Text>
      {sealed.map((c) => (
        <Stack key={c.id} space="space.050">
          <Text weight="medium">{describeCondition(c)}</Text>
          <NewConditionFields prefix={`${c.id}-`} type={c.type} values={valuesOf(c)} set={(key, value) => setValues((v) => ({ ...v, [c.id]: { ...(v[c.id] ?? toInput(c)), [key]: value } }))} />
        </Stack>
      ))}
      <Box>
        <Label labelFor="amend-reason">Reason for the change</Label>
        <TextArea id="amend-reason" defaultValue="" onChange={(e) => setReason(String(e.target.value ?? ""))} />
      </Box>
      <ProblemList problems={problems} />
      <Inline space="space.100">
        <LoadingButton appearance="primary" isLoading={saving} onClick={submit}>
          Save amendment
        </LoadingButton>
        <Button appearance="subtle" isDisabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </Inline>
    </Stack>
  );
}

function AmendmentLog({ amendments }: { amendments: readonly AmendmentView[] }) {
  if (amendments.length === 0) return null;
  return (
    <Stack space="space.100">
      <Heading size="xsmall">Amendments</Heading>
      {amendments.map((a, i) => (
        <Stack key={`${a.at}-${i}`} space="space.025">
          <Inline space="space.100" alignBlock="center" shouldWrap>
            {a.movedGoalpost && <Lozenge appearance="moved">Moved goalpost</Lozenge>}
            <Text size="small" color="color.text.subtle">
              {day(a.at)} by
            </Text>
            <User accountId={a.by} />
          </Inline>
          <Text size="small">{a.before === null ? `Added: ${a.after ?? ""}` : a.after === null ? `Removed: ${a.before}` : `Was: ${a.before}. Now: ${a.after}.`}</Text>
          <Text size="small" color="color.text.subtle">
            Reason: {a.reason}
          </Text>
        </Stack>
      ))}
    </Stack>
  );
}

function AnswerList({ firings }: { firings: readonly FiringView[] }) {
  const answered = firings.flatMap((f) => (f.answer !== null && f.answer.settledBy === undefined ? [{ ...f, answer: f.answer }] : []));
  if (answered.length === 0) return null;
  return (
    <Stack space="space.100">
      <Heading size="xsmall">Answers</Heading>
      {answered.map((f) => (
        <Stack key={f.id} space="space.025">
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge>{KIND_LABEL[f.answer.kind]}</Lozenge>
            {f.answer.late && <Lozenge appearance="moved">Late</Lozenge>}
            <Text size="small" color="color.text.subtle">
              {day(f.answer.at)}, on: {f.description}
            </Text>
          </Inline>
          <Text size="small">{f.answer.reason}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

function SealedView({ epicKey, clause, checking, onCheck, onChange }: { epicKey: string; clause: ClauseView; checking: boolean; onCheck: () => void; onChange: (panel: PanelState) => void }) {
  const [reviewing, setReviewing] = useState<string | undefined>(undefined);
  const [amending, setAmending] = useState(false);
  const waiting = clause.firings.filter((f) => f.answer === null);
  const stopped = clause.status === "stopped";
  return (
    <Stack space="space.200">
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center">
          <Heading size="small">Exit clause</Heading>
          <Lozenge appearance={stopped ? "default" : "inprogress"}>{stopped ? "Stopped" : "Sealed"}</Lozenge>
        </Inline>
        <Inline space="space.050" alignBlock="center" shouldWrap>
          <Text color="color.text.subtle">Sealed {day(clause.sealedAt)} by</Text>
          <User accountId={clause.owner} />
        </Inline>
        <Text color="color.text.subtle">
          {clause.team === "" ? "" : `Team: ${clause.team}. `}At the seal: {plural(clause.childCountAtSeal, "child item")}
          {clause.dueDateAtSeal === null ? ", no due date" : `, due ${clause.dueDateAtSeal}`}.
        </Text>
      </Stack>

      {waiting.map((firing) => {
        const condition = clause.sealed.find((c) => c.id === firing.conditionId);
        return reviewing === firing.id && condition !== undefined ? (
          <Stack key={firing.id} space="space.100">
            <FiringNotice firing={firing} isOwner={clause.isOwner} onReview={undefined} />
            <ReviewForm
              epicKey={epicKey}
              firing={firing}
              condition={condition}
              onCancel={() => setReviewing(undefined)}
              onAnswered={(panel) => {
                setReviewing(undefined);
                onChange(panel);
              }}
            />
          </Stack>
        ) : (
          <FiringNotice key={firing.id} firing={firing} isOwner={clause.isOwner} onReview={reviewing === undefined ? () => setReviewing(firing.id) : undefined} />
        );
      })}

      <Stack space="space.200">
        {clause.conditions.map((condition) => (
          <ConditionRow key={condition.id} condition={condition} />
        ))}
      </Stack>

      {clause.isOwner && !stopped && (amending ? (
        <AmendForm
          sealed={clause.sealed}
          onCancel={() => setAmending(false)}
          onAmended={(panel) => {
            setAmending(false);
            onChange(panel);
          }}
        />
      ) : (
        <Inline>
          <Button appearance="subtle" onClick={() => setAmending(true)}>
            Amend conditions
          </Button>
        </Inline>
      ))}

      <AnswerList firings={clause.firings} />
      <AmendmentLog amendments={clause.amendments} />

      {!stopped && (
        <Inline space="space.100" alignBlock="center" spread="space-between">
          <Text size="small" color="color.text.subtlest">
            {clause.lastCheckedAt === null ? "Not checked yet" : `Last checked ${time(clause.lastCheckedAt)}`}. Checks run daily.
          </Text>
          <LoadingButton isLoading={checking} onClick={onCheck}>
            Check now
          </LoadingButton>
        </Inline>
      )}
    </Stack>
  );
}

function Panel() {
  const [panel, setPanel] = useState<PanelState | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | undefined>(undefined);

  const checkNow = async () => {
    setChecking(true);
    try {
      setPanel(await call<PanelState>("checkNow"));
      setCheckError(undefined);
    } catch {
      setCheckError("The check did not run. Try Check now again in a minute.");
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    call<PanelState>("getPanel")
      .then((loaded) => {
        setPanel(loaded);
        // Opening the panel brings a stale clause up to date, so nobody reads yesterday's numbers as today's.
        if (loaded.clause?.stale === true) void checkNow();
      })
      .catch(() => setLoadError("The exit clause could not be loaded. Reload the page; if this is a fresh install, storage may still be getting set up."));
  }, []);

  if (loadError !== undefined) {
    return (
      <SectionMessage appearance="error">
        <Text>{loadError}</Text>
      </SectionMessage>
    );
  }
  if (panel === undefined) return <Text>Loading the exit clause…</Text>;

  const { clause } = panel;
  const drafting = clause === null || clause.status === "stopped";
  return (
    <Stack space="space.300">
      {panel.sample !== null && (
        <SectionMessage appearance="information" title={`Sample epic: day ${panel.sample.day}, ${panel.sample.date}`}>
          <Text>This epic runs on the sample clock. Move the clock forward on the Exit Clause page, in the Sample data tab.</Text>
        </SectionMessage>
      )}
      {clause !== null && <SealedView epicKey={panel.epicKey} clause={clause} checking={checking} onCheck={checkNow} onChange={setPanel} />}
      {checkError !== undefined && (
        <SectionMessage appearance="error">
          <Text>{checkError}</Text>
        </SectionMessage>
      )}
      {drafting && (
        <Stack space="space.200">
          {panel.overdue !== null && (
            <SectionMessage appearance="warning" title={`${plural(panel.overdue.days, "day")} past its due date`}>
              <Text>Due {panel.overdue.dueDate} and still open, with no exit clause watching it.</Text>
            </SectionMessage>
          )}
          <Stack space="space.050">
            <Heading size="small">{clause === null ? "Exit clause" : "A new exit clause"}</Heading>
            <Text>
              Write down when this epic should stop and be looked at again. Seal it once the team agrees: after that, any change needs a
              reason and stays visible.
            </Text>
          </Stack>
          <DraftEditor epicKey={panel.epicKey} initial={panel.draft} onSealed={setPanel} />
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <Panel />
  </React.StrictMode>,
);
