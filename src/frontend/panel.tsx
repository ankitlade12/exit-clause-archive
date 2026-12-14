import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  DatePicker,
  Heading,
  Inline,
  Label,
  LoadingButton,
  SectionMessage,
  Select,
  Stack,
  Text,
  Textfield,
} from "@forge/react";
import { call } from "./call";
import type { Condition, ConditionType } from "../domain/condition";
import { describeCondition } from "../domain/describe";

type SaveResult = { ok: true; draft: Condition[] } | { ok: false; problems: string[] };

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

function NewConditionFields({ type, values, set }: { type: ConditionType; values: ConditionInput; set: (key: string, value: string) => void }) {
  const number = (key: string, label: string) => (
    <Box>
      <Label labelFor={key}>{label}</Label>
      <Textfield id={key} type="number" value={values[key] ?? ""} onChange={(e) => set(key, e.target.value)} />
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
            <Label labelFor="jql">JQL query</Label>
            <Textfield id="jql" value={values.jql ?? ""} onChange={(e) => set("jql", e.target.value)} />
          </Box>
          {number("count", "Fires when it returns this many issues or more")}
        </Stack>
      );
    case "forecastSlip":
      return (
        <Box>
          <Label labelFor="targetDate">Fires when the 85% forecast finish date passes</Label>
          <DatePicker id="targetDate" value={values.targetDate ?? ""} onChange={(date: string) => set("targetDate", date)} />
        </Box>
      );
  }
}

function Panel() {
  const [draft, setDraft] = useState<Condition[] | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<ConditionType>("scopeGrowth");
  const [values, setValues] = useState<ConditionInput>({});

  useEffect(() => {
    call<{ draft: Condition[] }>("getPanel")
      .then((panel) => setDraft(panel.draft))
      .catch(() => setLoadError("The exit clause could not be loaded. Reload the page; if this is a fresh install, storage may still be getting set up."));
  }, []);

  const save = async (conditions: ConditionInput[]): Promise<boolean> => {
    setSaving(true);
    try {
      const result = await call<SaveResult>("saveDraft", { conditions });
      if (!result.ok) {
        setProblems(result.problems);
        return false;
      }
      setDraft(result.draft);
      setProblems([]);
      return true;
    } catch {
      setProblems(["The draft was not saved. Check your connection and try again."]);
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (loadError !== undefined) return <SectionMessage appearance="error"><Text>{loadError}</Text></SectionMessage>;
  if (draft === undefined) return <Text>Loading the exit clause…</Text>;

  const add = async () => {
    if (await save([...draft.map(toInput), { ...values, id: nextId(draft), type }])) setValues({});
  };

  return (
    <Stack space="space.200">
      <Stack space="space.050">
        <Heading size="small">Exit clause</Heading>
        <Text>Write down when this epic should stop and be looked at again. Seal it once the team agrees: after that, any change needs a reason and stays visible.</Text>
      </Stack>

      {draft.length === 0 ? (
        <Text>No conditions yet. Add up to three below, for example: child items grow by more than 30%.</Text>
      ) : (
        <Stack space="space.100">
          {draft.map((condition) => (
            <Inline key={condition.id} space="space.100" alignBlock="center" spread="space-between">
              <Text>{describeCondition(condition)}</Text>
              <Button appearance="subtle" isDisabled={saving} onClick={() => save(draft.filter((c) => c.id !== condition.id).map(toInput))}>
                Remove
              </Button>
            </Inline>
          ))}
        </Stack>
      )}

      {problems.length > 0 && (
        <SectionMessage appearance="error" title="Fix this before saving">
          {problems.map((p) => (
            <Text key={p}>{p}</Text>
          ))}
        </SectionMessage>
      )}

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
                setValues({});
              }}
            />
          </Box>
          <NewConditionFields type={type} values={values} set={(key, value) => setValues({ ...values, [key]: value })} />
          <Inline>
            <LoadingButton appearance="primary" isLoading={saving} onClick={add}>
              Add condition
            </LoadingButton>
          </Inline>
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
