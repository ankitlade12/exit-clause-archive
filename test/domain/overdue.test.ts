import { describe, expect, it } from "vitest";
import { overdueEpics, type EpicSighting } from "../../src/domain/overdue";

const sighting = (over: Partial<EpicSighting> & { readonly key: string }): EpicSighting => ({
  summary: "Notifications",
  projectKey: "MOBL",
  projectName: "Mobile Dev",
  dueDate: "2024-07-07",
  updated: "2025-10-02T10:00:00.000+0000",
  status: "To Do",
  statusCategory: "new",
  labels: [],
  ...over,
});

describe("overdue epics", () => {
  it("lists open epics past their due date, longest overdue first, in whole days, with the day of last activity", () => {
    const rows = overdueEpics([sighting({ key: "A-1", dueDate: "2026-12-01" }), sighting({ key: "B-2", dueDate: "2024-07-07" })], new Set(), "2026-12-15");
    expect(rows).toEqual([
      { key: "B-2", summary: "Notifications", projectKey: "MOBL", projectName: "Mobile Dev", dueDate: "2024-07-07", daysOverdue: 891, lastActivity: "2025-10-02", status: "To Do", statusCategory: "new" },
      { key: "A-1", summary: "Notifications", projectKey: "MOBL", projectName: "Mobile Dev", dueDate: "2026-12-01", daysOverdue: 14, lastActivity: "2025-10-02", status: "To Do", statusCategory: "new" },
    ]);
  });

  it("leaves out epics an open exit clause watches, sample epics on their own clock, and epics due today or later", () => {
    const rows = overdueEpics(
      [
        sighting({ key: "WATCHED-1" }),
        sighting({ key: "SAMPLE-1", labels: ["exit-clause-sample"] }),
        sighting({ key: "TODAY-1", dueDate: "2026-12-15" }),
        sighting({ key: "LATER-1", dueDate: "2027-01-10" }),
        sighting({ key: "LATE-1", dueDate: "2026-12-14" }),
      ],
      new Set(["WATCHED-1"]),
      "2026-12-15",
    );
    expect(rows.map((r) => r.key)).toEqual(["LATE-1"]);
  });

  it("breaks ties by key, so the order never shuffles between visits", () => {
    const rows = overdueEpics([sighting({ key: "B-1" }), sighting({ key: "A-1" })], new Set(), "2026-12-15");
    expect(rows.map((r) => r.key)).toEqual(["A-1", "B-1"]);
  });
});
