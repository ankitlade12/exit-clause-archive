/**
 * Jira reader tests. Response bodies follow the Jira Cloud REST v3 documentation (search/jql, issue, changelog,
 * field); re-record them on the demo site when it exists (ticket 03).
 */
import { describe, expect, it } from "vitest";
import type { Condition } from "../../src/domain/condition";
import { jiraReader, type JiraCall, type JiraRequest, type JiraResponse } from "../../src/jira/reader";

const ok = (body: unknown): JiraResponse => ({ status: 200, body });

function describeRequest(r: JiraRequest): string {
  switch (r.op) {
    case "search":
      return `search ${r.jql}${r.nextPageToken === undefined ? "" : ` @${r.nextPageToken}`}`;
    case "issue":
      return `issue ${r.key} ${r.fields.join(",")}`;
    case "changelog":
      return `changelog ${r.key} @${r.startAt}`;
    case "fields":
      return "fields";
    case "comment":
      return `comment ${r.key}`;
  }
}

function fakeJira(responses: Record<string, JiraResponse>): { call: JiraCall; made: string[] } {
  const made: string[] = [];
  const call: JiraCall = async (request) => {
    const key = describeRequest(request);
    made.push(key);
    const response = responses[key];
    if (response === undefined) throw new Error(`Unexpected Jira request: ${key}`);
    return response;
  };
  return { call, made };
}

const issue = (key: string, fields: Record<string, unknown> = {}) => ({ id: key.replace(/\D/g, ""), key, fields });
const now = new Date("2026-12-14T12:00:00.000Z");
const at = { now, priorDayWasLate: false };

const CHILDREN = 'search parent = "APP-1"';
const OPEN_CHILDREN = 'search parent = "APP-1" AND statusCategory != Done';

async function measure(responses: Record<string, JiraResponse>, condition: Condition, options = {}) {
  return jiraReader(fakeJira(responses).call, options).measure("APP-1", condition, at);
}

describe("scope growth", () => {
  it("counts every child of the epic across pages", async () => {
    const measured = await measure(
      {
        [CHILDREN]: ok({ issues: [issue("APP-2"), issue("APP-3")], nextPageToken: "p2" }),
        [`${CHILDREN} @p2`]: ok({ issues: [issue("APP-4")], isLast: true }),
      },
      { id: "c1", type: "scopeGrowth", threshold: 0.3 },
    );
    expect(measured).toMatchObject({ ok: true, condition: { measurement: { childCount: 3 } } });
  });
});

describe("date churn", () => {
  it("collects due-date changes from every changelog page, in UTC", async () => {
    const dueChange = (created: string, from: string | null, to: string) => ({
      id: created,
      created,
      items: [{ field: "duedate", fieldtype: "jira", fieldId: "duedate", from, fromString: from, to, toString: to }],
    });
    const measured = await measure(
      {
        "changelog APP-1 @0": ok({
          startAt: 0,
          maxResults: 2,
          total: 3,
          isLast: false,
          values: [
            dueChange("2026-12-02T10:00:00.000+0100", null, "2027-01-10"),
            { id: "s", created: "2026-12-03T10:00:00.000+0000", items: [{ field: "status", fieldId: "status", from: "1", to: "3" }] },
          ],
        }),
        "changelog APP-1 @2": ok({ startAt: 2, maxResults: 2, total: 3, isLast: true, values: [dueChange("2026-12-05T08:30:00.000+0000", "2027-01-10", "2027-01-24")] }),
      },
      { id: "c2", type: "dateChurn", threshold: 3 },
    );
    expect(measured).toMatchObject({
      ok: true,
      condition: {
        measurement: {
          dueDateChanges: [
            { at: "2026-12-02T09:00:00.000Z", from: null, to: "2027-01-10" },
            { at: "2026-12-05T08:30:00.000Z", from: "2027-01-10", to: "2027-01-24" },
          ],
        },
      },
    });
  });
});

describe("blocker age", () => {
  const blocks = (direction: "inwardIssue" | "outwardIssue", key: string, name = "Blocks") => ({
    id: `${direction}-${key}`,
    type: { id: "10000", name, inward: "is blocked by", outward: "blocks" },
    [direction]: { id: "1", key, fields: { status: { statusCategory: { key: "indeterminate" } } } },
  });

  it("finds the open issues that block the epic or its open children, with their creation times", async () => {
    const measured = await measure(
      {
        "issue APP-1 issuelinks": ok(issue("APP-1", { issuelinks: [blocks("inwardIssue", "OPS-7"), blocks("outwardIssue", "APP-30"), blocks("inwardIssue", "APP-31", "Relates")] })),
        [OPEN_CHILDREN]: ok({ issues: [issue("APP-2", { issuelinks: [blocks("inwardIssue", "OPS-9")] }), issue("APP-3", { issuelinks: [] })], isLast: true }),
        'search key in ("OPS-7", "OPS-9") AND statusCategory != Done': ok({
          issues: [issue("OPS-9", { created: "2026-11-20T09:00:00.000+0000" })],
          isLast: true,
        }),
      },
      { id: "c3", type: "blockerAge", thresholdDays: 10 },
    );
    expect(measured).toMatchObject({
      ok: true,
      condition: { measurement: { openBlockers: [{ blockerKey: "OPS-9", blockedKey: "APP-2", createdAt: "2026-11-20T09:00:00.000Z" }] } },
    });
  });

  it("needs no further search when nothing blocks the epic", async () => {
    const measured = await measure(
      { "issue APP-1 issuelinks": ok(issue("APP-1", { issuelinks: [] })), [OPEN_CHILDREN]: ok({ issues: [], isLast: true }) },
      { id: "c3", type: "blockerAge", thresholdDays: 10 },
    );
    expect(measured).toMatchObject({ ok: true, condition: { measurement: { openBlockers: [] } } });
  });
});

describe("custom count", () => {
  const condition: Condition = { id: "c4", type: "customCount", jql: "project = APP AND labels = escalation", threshold: 5 };

  it("counts the query's results", async () => {
    const measured = await measure({ "search project = APP AND labels = escalation": ok({ issues: [issue("APP-8")], isLast: true }) }, condition);
    expect(measured).toMatchObject({ ok: true, condition: { measurement: { count: 1 } } });
  });

  it("is unmeasured, with Jira's own words, when Jira rejects the query", async () => {
    const measured = await measure(
      { "search project = APP AND labels = escalation": { status: 400, body: { errorMessages: ["The value 'APP' does not exist for the field 'project'."], errors: {} } } },
      condition,
    );
    expect(measured).toEqual({ ok: false, conditionId: "c4", reason: "Jira rejected the request: The value 'APP' does not exist for the field 'project'." });
  });
});

describe("forecast slip", () => {
  const condition: Condition = { id: "c5", type: "forecastSlip", targetDate: "2027-02-01" };

  it("counts open children and the project's throughput for the children's issue types", async () => {
    const measured = await measure(
      {
        [OPEN_CHILDREN]: ok({ issues: [issue("APP-2"), issue("APP-3")], isLast: true }),
        [CHILDREN]: ok({ issues: [issue("APP-2", { issuetype: { name: "Story" } }), issue("APP-3", { issuetype: { name: "Bug" } }), issue("APP-4", { issuetype: { name: "Story" } })], isLast: true }),
        "issue APP-1 project": ok(issue("APP-1", { project: { key: "APP", name: "Checkout" } })),
        'search project = "APP" AND issuetype in ("Story", "Bug") AND resolved >= "2026-09-20"': ok({
          issues: [
            issue("APP-90", { resolutiondate: "2026-09-21T01:00:00.000+0000" }),
            issue("APP-91", { resolutiondate: "2026-12-08T10:00:00.000+0000" }),
            issue("APP-92", { resolutiondate: "2026-12-14T09:00:00.000+0000" }),
          ],
          isLast: true,
        }),
      },
      condition,
    );
    expect(measured).toMatchObject({
      ok: true,
      condition: { measurement: { remainingCount: 2, priorDayWasLate: false, weeklyThroughput: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] } },
    });
  });

  it("uses a stored throughput history in place of Jira's when given one (sample epics)", async () => {
    const stored = [2, 2, 1, 3, 2, 2, 2, 1, 2, 3, 2, 2];
    const measured = await measure({ [OPEN_CHILDREN]: ok({ issues: [issue("APP-2")], isLast: true }) }, condition, { throughput: stored });
    expect(measured).toMatchObject({ ok: true, condition: { measurement: { remainingCount: 1, weeklyThroughput: stored } } });
  });
});

describe("when Jira cannot answer", () => {
  const condition: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };

  it.each([
    [401, "The app is not allowed to read this yet; check that it can browse the project"],
    [403, "The app is not allowed to read this yet; check that it can browse the project"],
    [429, "Jira asked the app to slow down; the next check will retry"],
    [503, "Jira answered with an error (503); the next check will retry"],
  ])("a %i response gives an unmeasured reading with a reason", async (status, reason) => {
    expect(await measure({ [CHILDREN]: { status, body: null } }, condition)).toEqual({ ok: false, conditionId: "c1", reason });
  });

  it("refuses to guess a count over 1,000", async () => {
    const page = (n: number) => ok({ issues: Array.from({ length: 100 }, (_, i) => issue(`APP-${n * 100 + i}`)), nextPageToken: `p${n + 1}` });
    const responses = Object.fromEntries(Array.from({ length: 11 }, (_, n) => [n === 0 ? CHILDREN : `${CHILDREN} @p${n}`, page(n)]));
    expect(await measure(responses, condition)).toEqual({ ok: false, conditionId: "c1", reason: "More than 1,000 issues match; too many to count exactly" });
  });
});

describe("the epic's facts at the seal", () => {
  const teamField = { id: "customfield_10001", name: "Team", schema: { type: "team", custom: "com.atlassian.jira.plugin.system.customfieldtypes:atlassian-team", customId: 10001 } };

  it("takes the team from the epic's Team field", async () => {
    const { call } = fakeJira({
      fields: ok([{ id: "duedate", name: "Due date", schema: { type: "date", system: "duedate" } }, teamField]),
      "issue APP-1 duedate,project,customfield_10001": ok(
        issue("APP-1", { duedate: "2027-01-10", project: { key: "APP", name: "Checkout" }, customfield_10001: { id: "a1b2", name: "Payments" } }),
      ),
    });
    expect(await jiraReader(call).epic("APP-1")).toEqual({ projectKey: "APP", team: "Payments", dueDate: "2027-01-10" });
  });

  it("falls back to the project's name when the Team field is empty or missing", async () => {
    const { call } = fakeJira({
      fields: ok([teamField]),
      "issue APP-1 duedate,project,customfield_10001": ok(issue("APP-1", { duedate: null, project: { key: "APP", name: "Checkout" }, customfield_10001: null })),
    });
    expect(await jiraReader(call).epic("APP-1")).toEqual({ projectKey: "APP", team: "Checkout", dueDate: null });

    const { call: noField } = fakeJira({ fields: ok([]), "issue APP-1 duedate,project": ok(issue("APP-1", { project: { key: "APP", name: "Checkout" } })) });
    expect(await jiraReader(noField).epic("APP-1")).toEqual({ projectKey: "APP", team: "Checkout", dueDate: null });
  });

  it("asks Jira once for a request the same check makes twice", async () => {
    const { call, made } = fakeJira({ [CHILDREN]: ok({ issues: [issue("APP-2", { issuetype: { name: "Story" } })], isLast: true }) });
    const reader = jiraReader(call);
    await reader.childCount("APP-1");
    await reader.measure("APP-1", { id: "c1", type: "scopeGrowth", threshold: 0.3 }, at);
    expect(made).toEqual([CHILDREN]);
  });
});
