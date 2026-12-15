import React, { useEffect, useState } from "react";
import { Box, Button, Inline, Label, Link, LoadingButton, SectionMessage, Select, Stack, Text } from "@forge/react";
import { call } from "./call";
import type { SampleJob, SampleSummary } from "../app/sample";

type SampleResponse = { sample: SampleSummary | null; job: SampleJob };
type StartResult = { ok: true } | { ok: false; problems: string[] };
type Project = { key: string; name: string };

const RUNNING: Record<NonNullable<SampleJob["running"]>, string> = {
  load: "Loading the sample data. This takes about a minute; you can leave this page and come back.",
  advance: "Advancing the sample clock and checking the sample clauses. This takes up to a minute.",
  remove: "Removing the sample data. This takes a minute or two; you can leave this page and come back.",
};
const POLL_MS = 3_000;

/** Sample data for judges: load into a project they pick, play the story on the sample clock, remove it all. */
export function SampleData() {
  const [state, setState] = useState<SampleResponse | undefined>(undefined);
  const [projects, setProjects] = useState<Project[] | undefined>(undefined);
  const [projectKey, setProjectKey] = useState<string | undefined>(undefined);
  const [problems, setProblems] = useState<string[]>([]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [starting, setStarting] = useState(false);

  const refresh = () =>
    call<SampleResponse>("getSample")
      .then(setState)
      .catch(() => setProblems(["The sample data status could not be loaded. Reload the page."]));

  useEffect(() => {
    void refresh();
    call<{ projects: Project[] }>("listProjects")
      .then((r) => setProjects(r.projects))
      .catch(() => setProjects([]));
  }, []);

  // While a job runs, poll until it finishes.
  const running = state?.job.running ?? null;
  useEffect(() => {
    if (running === null) return;
    const timer = setTimeout(() => void refresh(), POLL_MS);
    return () => clearTimeout(timer);
  }, [running, state]);

  const start = async (payload: Record<string, unknown>) => {
    setStarting(true);
    setProblems([]);
    try {
      const result = await call<StartResult>("startSample", payload);
      if (!result.ok) setProblems(result.problems);
      setConfirmRemove(false);
      await refresh();
    } catch {
      setProblems(["The sample action could not be started. Check your connection and try again."]);
    } finally {
      setStarting(false);
    }
  };

  if (state === undefined) return <Text>Loading…</Text>;
  const { sample, job } = state;
  const busy = starting || running !== null;

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Text>
          Sample data shows the whole loop in a few minutes: four labelled epics with child items, exit clauses sealed on three of them for you, and
          a sample clock you move forward a day or a week at a time. Only the sample epics run on the sample clock; the rest of Jira keeps real time.
        </Text>
      </Stack>

      {running !== null && (
        <SectionMessage appearance="information">
          <Text>{RUNNING[running]}</Text>
        </SectionMessage>
      )}
      {running === null && job.error !== null && (
        <SectionMessage appearance="error" title="The last sample action did not finish">
          <Text>{job.error}</Text>
        </SectionMessage>
      )}
      {problems.length > 0 && (
        <SectionMessage appearance="error">
          {problems.map((p) => (
            <Text key={p}>{p}</Text>
          ))}
        </SectionMessage>
      )}

      {sample === null ? (
        <Stack space="space.150">
          <Box>
            <Label labelFor="sample-project">Project to load the sample epics into</Label>
            <Select
              inputId="sample-project"
              isLoading={projects === undefined}
              options={(projects ?? []).map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))}
              onChange={(option: { value: string }) => setProjectKey(option.value)}
            />
          </Box>
          <Text size="small" color="color.text.subtle">
            Every issue it creates is labelled exit-clause-sample, and Remove sample data deletes them all.
          </Text>
          <Inline>
            <LoadingButton appearance="primary" isLoading={starting} isDisabled={busy || projectKey === undefined} onClick={() => start({ kind: "load", projectKey })}>
              Load sample data
            </LoadingButton>
          </Inline>
        </Stack>
      ) : (
        <Stack space="space.200">
          <SectionMessage appearance="information" title={`Sample clock: day ${sample.day} of 21, ${sample.date}`}>
            <Text>
              {sample.complete
                ? "The sample story is complete. Open the sample epics to answer their firings, then see the Ledger tab."
                : "Advance the clock to play the story. Planted conditions fire in weeks 1 and 2; unanswered firings become ignored after five working days."}
            </Text>
          </SectionMessage>
          <Stack space="space.100">
            {sample.epics.map((epic) => (
              <Inline key={epic.key} space="space.100" alignBlock="center" shouldWrap>
                <Link href={`/browse/${epic.key}`}>{epic.key}</Link>
                <Text>
                  {epic.summary}, {epic.team}.{" "}
                  {epic.sealedByLoader
                    ? "Exit clause sealed for you."
                    : epic.hasClause
                      ? "Exit clause sealed."
                      : "No clause yet: open it and write your own, for example child items grow more than 30%, then advance a week."}
                </Text>
              </Inline>
            ))}
          </Stack>
          <Inline space="space.100" shouldWrap>
            <Button isDisabled={busy || sample.complete} onClick={() => start({ kind: "advance", days: 1 })}>
              Advance one day
            </Button>
            <Button appearance="primary" isDisabled={busy || sample.complete} onClick={() => start({ kind: "advance", days: 7 })}>
              Advance one week
            </Button>
            {!confirmRemove && (
              <Button appearance="subtle" isDisabled={busy} onClick={() => setConfirmRemove(true)}>
                Remove sample data
              </Button>
            )}
          </Inline>
          {confirmRemove && (
            <SectionMessage appearance="warning" title="Remove the sample data?">
              <Stack space="space.100">
                <Text>This permanently deletes every sample issue in {sample.projectKey}, and the sample clauses with their firings and answers.</Text>
                <Inline space="space.100">
                  <Button appearance="danger" isDisabled={busy} onClick={() => start({ kind: "remove" })}>
                    Delete sample data
                  </Button>
                  <Button appearance="subtle" onClick={() => setConfirmRemove(false)}>
                    Keep it
                  </Button>
                </Inline>
              </Stack>
            </SectionMessage>
          )}
        </Stack>
      )}
    </Stack>
  );
}
