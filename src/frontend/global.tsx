import React, { useEffect, useState } from "react";
import ForgeReconciler, { Box, DynamicTable, EmptyState, Heading, SectionMessage, Stack, Tab, TabList, TabPanel, Tabs, Text } from "@forge/react";
import { call } from "./call";
import { SampleData } from "./sample";
import type { LedgerView } from "../app/ledger";
import type { LedgerRow } from "../domain/clause";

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

  const fired = view.byTeam.reduce((sum, row) => sum + row.fired, 0);
  return (
    <Stack space="space.400">
      {intro}
      {view.clauses === 0 ? (
        <EmptyState
          header="No sealed exit clauses yet"
          description="Open any epic, write an exit clause in its Exit Clause panel and seal it; its conditions are checked every day, and the first firing shows here. To see the whole loop in minutes, load the sample data from the Sample data tab."
        />
      ) : (
        <Stack space="space.400">
          {fired === 0 && (
            <SectionMessage appearance="information">
              <Text>No condition has fired yet. Every sealed condition is checked daily; a firing appears here as soon as one crosses its level.</Text>
            </SectionMessage>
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
  // UI Kit keeps every panel mounted, so the ledger mounts only while shown: each visit reloads it after the sample clock moves.
  const [tab, setTab] = useState(0);
  return (
    <Tabs id="exit-clause-tabs" selected={tab} onChange={(index) => setTab(index)}>
      <TabList>
        <Tab>Ledger</Tab>
        <Tab>Sample data</Tab>
      </TabList>
      <TabPanel>
        <Box paddingBlockStart={PANEL_TOP}>{tab === 0 && <Ledger />}</Box>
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
