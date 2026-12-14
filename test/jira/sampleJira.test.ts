/** The sample writer over Jira REST. Bodies follow the Jira Cloud REST v3 documentation; re-record on the demo site. */
import { describe, expect, it } from "vitest";
import { sampleJira } from "../../src/jira/sampleJira";
import type { JiraRequest, JiraResponse } from "../../src/jira/requests";

function fake(answer: (r: JiraRequest, made: JiraRequest[]) => JiraResponse | undefined) {
  const made: JiraRequest[] = [];
  const call = async (r: JiraRequest) => {
    made.push(r);
    const response = answer(r, made);
    if (response === undefined) throw new Error(`Unexpected request ${JSON.stringify(r)}`);
    return response;
  };
  return { jira: sampleJira(call), made };
}
const ok = (body: unknown = null): JiraResponse => ({ status: 200, body });

describe("issue types", () => {
  it("picks the epic level and a Story (else Task) for children, never a subtask", async () => {
    const { jira } = fake((r) =>
      r.op === "project"
        ? ok({ issueTypes: [{ id: "1", name: "Subtask", subtask: true, hierarchyLevel: -1 }, { id: "2", name: "Task", subtask: false, hierarchyLevel: 0 }, { id: "3", name: "Story", subtask: false, hierarchyLevel: 0 }, { id: "4", name: "Epic", subtask: false, hierarchyLevel: 1 }] })
        : undefined,
    );
    expect(await jira.issueTypes("SAM")).toEqual({ epic: "4", child: "3" });
  });

  it("says plainly when the project has no epics", async () => {
    const { jira } = fake((r) => (r.op === "project" ? ok({ issueTypes: [{ id: "2", name: "Task", hierarchyLevel: 0 }] }) : undefined));
    await expect(jira.issueTypes("SAM")).rejects.toThrow("SAM has no epic issue type; pick a Jira software project");
  });
});

describe("creating issues", () => {
  it("sends the fields Jira expects and returns the keys made, with Jira's reasons for any it refused", async () => {
    const { jira, made } = fake((r) =>
      r.op === "createIssues"
        ? { status: 201, body: { issues: [{ id: "10", key: "SAM-10" }], errors: [{ status: 400, failedElementNumber: 1, elementErrors: { errorMessages: [], errors: { summary: "Summary is too long." } } }] } }
        : undefined,
    );
    const result = await jira.createIssues([
      { projectKey: "SAM", typeId: "3", summary: "Item 1 (sample)", labels: ["exit-clause-sample"], parentKey: "SAM-1" },
      { projectKey: "SAM", typeId: "3", summary: "x".repeat(300), labels: ["exit-clause-sample"], dueDate: "2027-03-05" },
    ]);
    expect(result).toEqual({ keys: ["SAM-10"], problems: ["Summary is too long."] });
    expect(made[0]).toEqual({
      op: "createIssues",
      issueUpdates: [
        { fields: { project: { key: "SAM" }, issuetype: { id: "3" }, summary: "Item 1 (sample)", labels: ["exit-clause-sample"], parent: { key: "SAM-1" } } },
        { fields: { project: { key: "SAM" }, issuetype: { id: "3" }, summary: "x".repeat(300), labels: ["exit-clause-sample"], duedate: "2027-03-05" } },
      ],
    });
  });
});

describe("linking the sample blocker", () => {
  const blocks = (id: string, side: "inwardIssue" | "outwardIssue", key: string) => ({ id, type: { name: "Blocks" }, [side]: { key } });

  it("does nothing when the epic already reads as blocked by it", async () => {
    const { jira, made } = fake((r) => (r.op === "issue" ? ok({ key: "SAM-3", fields: { issuelinks: [blocks("7", "inwardIssue", "SAM-9")] } }) : undefined));
    await jira.linkBlocks("SAM-9", "SAM-3");
    expect(made.map((r) => r.op)).toEqual(["issue"]);
  });

  it("replaces a new link that reads the wrong way round", async () => {
    let links: unknown[] = [];
    const { jira, made } = fake((r) => {
      if (r.op === "issue") return ok({ key: "SAM-3", fields: { issuelinks: links } });
      if (r.op === "createLink") {
        links = r.blocker === "SAM-9" ? [blocks("7", "outwardIssue", "SAM-9")] : [blocks("8", "inwardIssue", "SAM-9")];
        return { status: 201, body: null };
      }
      if (r.op === "deleteLink") return { status: 204, body: null };
      return undefined;
    });
    await jira.linkBlocks("SAM-9", "SAM-3");
    expect(made.filter((r) => r.op !== "issue")).toEqual([
      { op: "createLink", blocker: "SAM-9", blocked: "SAM-3" },
      { op: "deleteLink", id: "7" },
      { op: "createLink", blocker: "SAM-3", blocked: "SAM-9" },
    ]);
  });
});

describe("resolving and deleting", () => {
  it("resolves through the workflow's transition to a done status", async () => {
    const { jira, made } = fake((r) => {
      if (r.op === "transitions") return ok({ transitions: [{ id: "11", to: { statusCategory: { key: "indeterminate" } } }, { id: "31", to: { statusCategory: { key: "done" } } }] });
      if (r.op === "transition") return { status: 204, body: null };
      return undefined;
    });
    await jira.resolve("SAM-5");
    expect(made.at(-1)).toEqual({ op: "transition", key: "SAM-5", id: "31" });
  });

  it("treats an issue that is already gone as deleted, and reports a refusal", async () => {
    const { jira } = fake((r) => (r.op === "deleteIssue" ? { status: r.key === "SAM-5" ? 404 : 403, body: null } : undefined));
    await jira.deleteIssue("SAM-5");
    await expect(jira.deleteIssue("SAM-6")).rejects.toThrow("Jira refused to delete SAM-6 (403): the app needs permission to delete issues in this project");
  });
});
