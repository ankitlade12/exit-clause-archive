import { describe, expect, it } from "vitest";
import { loadOverdue } from "../../src/app/overdue";
import type { ClauseEvent } from "../../src/domain/history";
import type { JiraRequest, JiraResponse } from "../../src/jira/requests";
import { memoryStore } from "./fakes";

const seal = (epicKey: string): ClauseEvent => ({
  kind: "seal",
  seq: 1,
  at: "2026-12-01T09:00:00.000Z",
  by: "owner-1",
  epicKey,
  projectKey: "MOBL",
  team: "Growth",
  conditions: [{ id: "c1", type: "scopeGrowth", threshold: 0.3 }],
  baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
});

const epic = (key: string, duedate: string) => ({
  key,
  fields: {
    summary: "Notifications",
    duedate,
    updated: "2025-10-02T10:00:00.000+0000",
    status: { name: "In Progress", statusCategory: { key: "indeterminate" } },
    project: { key: "MOBL", name: "Mobile Dev" },
    labels: [],
  },
});

function jira(answer: JiraResponse) {
  const asked: JiraRequest[] = [];
  return { asked, call: async (request: JiraRequest) => (asked.push(request), answer) };
}

const now = new Date("2026-12-15T03:00:00.000Z");

describe("the overdue epics list", () => {
  it("asks Jira for open epics due before today and lists the ones no open clause watches", async () => {
    const { store } = memoryStore();
    await store.appendEvent("MOBL-5~1", seal("MOBL-5"));
    const { asked, call } = jira({ status: 200, body: { issues: [epic("MOBL-2", "2024-07-07"), epic("MOBL-5", "2025-01-01")] } });

    const view = await loadOverdue(store, call, now);

    expect(asked).toEqual([
      {
        op: "search",
        jql: 'issuetype = Epic AND statusCategory != Done AND duedate < "2026-12-15" ORDER BY duedate ASC, key ASC',
        fields: ["summary", "duedate", "updated", "status", "project", "labels"],
      },
    ]);
    expect(view).toEqual({
      ok: true,
      more: false,
      epics: [
        {
          key: "MOBL-2",
          summary: "Notifications",
          projectKey: "MOBL",
          projectName: "Mobile Dev",
          dueDate: "2024-07-07",
          daysOverdue: 891,
          lastActivity: "2025-10-02",
          status: "In Progress",
          statusCategory: "indeterminate",
        },
      ],
    });
  });

  it("says when Jira has more overdue epics than one page holds", async () => {
    const { call } = jira({ status: 200, body: { issues: [epic("MOBL-2", "2024-07-07")], nextPageToken: "page-2" } });
    expect(await loadOverdue(memoryStore().store, call, now)).toMatchObject({ ok: true, more: true });
  });

  it("passes on Jira's reason when it rejects the search", async () => {
    const { call } = jira({ status: 400, body: { errorMessages: ["The value 'Epic' does not exist for the field 'issuetype'."] } });
    expect(await loadOverdue(memoryStore().store, call, now)).toEqual({
      ok: false,
      problem: "Jira rejected the search: The value 'Epic' does not exist for the field 'issuetype'.",
    });
  });
});
