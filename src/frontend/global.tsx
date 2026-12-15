import React, { useEffect, useState } from "react";
import ForgeReconciler, { Box, Button, DynamicTable, EmptyState, Heading, Link, Lozenge, SectionMessage, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text, xcss } from "@forge/react";
import { rovo } from "@forge/bridge";
import { call } from "./call";
import { AGENT, useRovo } from "./rovo";
import { SampleData } from "./sample";
import type { LedgerView } from "../app/ledger";
import type { OverdueView } from "../app/overdue";
import type { LedgerRow } from "../domain/clause";
import { describeLedger } from "../domain/describe";
import type { OverdueEpic } from "../domain/overdue";

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

const OVERDUE_HEAD = {
  cells: [
    { key: "epic", content: "Epic" },
    { key: "project", content: "Project" },
    { key: "status", content: "Status" },
    { key: "due", content: "Due" },
    { key: "overdue", content: "Overdue" },
    { key: "updated", content: "Last updated" },
  ],
};

/** Dates and day counts stay on one line; the table wraps the epic's summary instead. */
const ONE_LINE = xcss({ minWidth: "max-content" });
const oneLine = (text: string) => (
  <Box xcss={ONE_LINE}>
    <Text>{text}</Text>
  </Box>
);

function OverdueTable({ epics }: { epics: readonly OverdueEpic[] }) {
  return (
    <DynamicTable
      head={OVERDUE_HEAD}
      rowsPerPage={25}
      rows={epics.map((epic) => ({
        key: epic.key,
        cells: [
          {
            key: "epic",
            content: (
              <Text>
                <Link href={`/browse/${epic.key}`}>{epic.key}</Link> {epic.summary}
              </Text>
            ),
          },
          { key: "project", content: epic.projectName },
          {
            key: "status",
            content: (
              <Box xcss={ONE_LINE}>
                <Lozenge appearance={epic.statusCategory === "indeterminate" ? "inprogress" : "default"}>{epic.status}</Lozenge>
              </Box>
            ),
          },
          { key: "due", content: oneLine(epic.dueDate) },
          { key: "overdue", content: oneLine(plural(epic.daysOverdue, "day")) },
          { key: "updated", content: oneLine(epic.lastActivity) },
        ],
      }))}
    />
  );
}

function OverdueEpics() {
  const [view, setView] = useState<OverdueView | undefined>(undefined);
  const rovoEnabled = useRovo();

  useEffect(() => {
    call<OverdueView>("getOverdue")
      .then(setView)
      .catch(() => setView({ ok: false, problem: "The overdue epics could not be loaded; reload the page to try again" }));
  }, []);

  const intro = (
    <Stack space="space.100">
      <Heading size="large">Overdue epics</Heading>
      <Text>Open epics past their due date that no exit clause watches, longest overdue first. Only epics you can see are listed.</Text>
    </Stack>
  );

  if (view === undefined) {
    return (
      <Stack space="space.300">
        {intro}
        <Text>Looking for overdue epics…</Text>
      </Stack>
    );
  }
  if (!view.ok) {
    return (
      <Stack space="space.300">
        {intro}
        <SectionMessage appearance="error">
          <Text>{view.problem}.</Text>
        </SectionMessage>
      </Stack>
    );
  }
  const [longest] = view.epics;
  if (longest === undefined) {
    return (
      <Stack space="space.300">
        {intro}
        <EmptyState header="No overdue epics" description="Every open epic you can see is on schedule, has no due date, or has an exit clause watching it." />
      </Stack>
    );
  }
  const count = view.epics.length;
  return (
    <Stack space="space.400">
      {intro}
      <Stack space="space.150">
        <Text>
          <Strong>
            {view.more ? "At least " : ""}
            {plural(count, "open epic")} {count === 1 ? "is" : "are"} past {count === 1 ? "its" : "their"} due date with no exit clause.
          </Strong>{" "}
          The longest is {plural(longest.daysOverdue, "day")} overdue.
        </Text>
        <Text color="color.text.subtle">
          Open an epic to write its exit clause in the Exit Clause panel; if the panel is not showing, open it from the Apps button under the
          epic&apos;s title.
        </Text>
        {rovoEnabled && (
          <Box>
            <Button onClick={() => void rovo.open({ ...AGENT, prompt: "Which overdue epics have no exit clause? Help me write one for the epic that needs it most." })}>
              Ask Rovo where to start
            </Button>
          </Box>
        )}
      </Stack>
      <OverdueTable epics={view.epics} />
      {view.more && <Text color="color.text.subtle">Jira holds more overdue epics than one search returns; these are the longest overdue.</Text>}
    </Stack>
  );
}

const COLUMNS: ReadonlyArray<readonly [key: string, heading: string, value: (row: LedgerRow) => string]> = [
  ["fired", "Fired", (r) => String(r.fired)],
  ["onTime", "Answered on time", (r) => String(r.answeredOnTime)],
  ["ignored", "Ignored", (r) => String(r.ignored)],
  ["awaiting", "Awaiting answer", (r) => String(r.awaiting)],
  ["continue", "Continue", (r) => String(r.answers.continue)],
  ["change", "Change", (r) => String(r.answers.change)],
  ["stop", "Stop", (r) => String(r.answers.stop)],
  ["moved", "Moved goalposts", (r) => String(r.movedGoalposts)],
  ["followThrough", "Follow-through", (r) => (r.followThrough === null ? "Not yet due" : `${Math.round(r.followThrough * 100)}%`)],
];

function LedgerTable({ rows, groupHeading }: { rows: readonly LedgerRow[]; groupHeading: string }) {
  return (
    <DynamicTable
      head={{ cells: [{ key: "group", content: groupHeading }, ...COLUMNS.map(([key, heading]) => ({ key, content: heading }))] }}
      rows={rows.map((row) => ({
        key: row.group,
        cells: [{ key: "group", content: row.group }, ...COLUMNS.map(([key, , value]) => ({ key, content: value(row) }))],
      }))}
    />
  );
}

/** One sentence over every team, leading with follow-through: the number the ledger exists for. */
function LedgerSummary({ row }: { row: LedgerRow }) {
  const { headline, detail } = describeLedger(row);
  return (
    <Text>
      <Strong>{headline}</Strong> {detail}
    </Text>
  );
}

function Ledger() {
  const [view, setView] = useState<LedgerView | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    call<LedgerView>("getLedger")
      .then(setView)
      .catch(() => setError("The ledger could not be loaded. Reload the page; if this is a fresh install, storage may still be getting set up."));
  }, []);

  const intro = (
    <Stack space="space.100">
      <Heading size="large">Follow-through ledger</Heading>
      <Text>
        How each team answered its exit clauses. Follow-through is the share of firings answered within five working days, out of those
        whose five days are over. Counts only: no person is named.
      </Text>
    </Stack>
  );

  if (error !== undefined) {
    return (
      <Stack space="space.300">
        {intro}
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      </Stack>
    );
  }
  if (view === undefined) {
    return (
      <Stack space="space.300">
        {intro}
        <Text>Loading the ledger…</Text>
      </Stack>
    );
  }

  return (
    <Stack space="space.400">
      {intro}
      {view.overall === null ? (
        <EmptyState
          header="No sealed exit clauses yet"
          description="Open any epic, write an exit clause in its Exit Clause panel and seal it; its conditions are checked every day, and the first firing shows here. To see the whole loop in minutes, load the sample data from the Sample data tab."
        />
      ) : (
        <Stack space="space.400">
          {view.overall.fired === 0 ? (
            <SectionMessage appearance="information">
              <Text>No condition has fired yet. Every sealed condition is checked daily; a firing appears here as soon as one crosses its level.</Text>
            </SectionMessage>
          ) : (
            <LedgerSummary row={view.overall} />
          )}
          <Stack space="space.150">
            <Heading size="small">By team</Heading>
            <LedgerTable rows={view.byTeam} groupHeading="Team" />
          </Stack>
          <Stack space="space.150">
            <Heading size="small">By project</Heading>
            <LedgerTable rows={view.byProject} groupHeading="Project" />
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}

/** Space between the tab underline and each panel's content. */
const PANEL_TOP = "space.300";

function GlobalPage() {
  // UI Kit keeps every panel mounted, so the overdue list and the ledger mount only while shown: each visit reloads them,
  // after a clause is sealed or the sample clock moves.
  const [tab, setTab] = useState(0);
  return (
    <Tabs id="exit-clause-tabs" selected={tab} onChange={(index) => setTab(index)}>
      <TabList>
        <Tab>Overdue epics</Tab>
        <Tab>Ledger</Tab>
        <Tab>Sample data</Tab>
      </TabList>
      <TabPanel>
        <Box paddingBlockStart={PANEL_TOP}>{tab === 0 && <OverdueEpics />}</Box>
      </TabPanel>
      <TabPanel>
        <Box paddingBlockStart={PANEL_TOP}>{tab === 1 && <Ledger />}</Box>
      </TabPanel>
      <TabPanel>
        <Box paddingBlockStart={PANEL_TOP}>
          <SampleData />
        </Box>
      </TabPanel>
    </Tabs>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <GlobalPage />
  </React.StrictMode>,
);
