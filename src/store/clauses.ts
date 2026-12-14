/** The Forge SQL clause store. Insert-only, except one check result per clause per check day and a notice's claim and post (ADR 0008). */
import { epicKeyOf, type ClauseStore } from "../app/store";
import type { AnswerKind } from "../domain/clause";
import type { Condition } from "../domain/condition";
import type { Baseline, Reading } from "../domain/evaluate";
import type { ClauseEvent } from "../domain/history";
import { select, write } from "./db";
import { loadDraft, saveDraft } from "./drafts";

interface EventRow {
  readonly clause_id: string;
  readonly seq: number | string;
  readonly kind: string;
  readonly epic_key: string;
  readonly project_key: string | null;
  readonly team: string | null;
  readonly actor: string;
  readonly reason: string | null;
  readonly body: string;
  readonly occurred_at: string;
}

interface EventBody {
  readonly conditions?: readonly Condition[];
  readonly baseline?: Baseline;
  readonly firingId?: string;
  readonly lookAgainAt?: Condition;
}

const ANSWER_KINDS: readonly string[] = ["continue", "change", "stop"] satisfies AnswerKind[];

export const sqlClauseStore: ClauseStore = {
  loadDraft,
  saveDraft,

  async purgeEpic(epicKey) {
    for (const clauseId of await sqlClauseStore.clauseIds(epicKey)) {
      for (const table of ["notice", "check_result", "firing", "clause_event"]) {
        await write(`DELETE FROM ${table} WHERE clause_id = ?`, clauseId);
      }
    }
    await write("DELETE FROM draft WHERE epic_key = ?", epicKey);
  },

  async clauseIds(epicKey) {
    const rows = await select<{ clause_id: string }>("SELECT clause_id FROM clause_event WHERE epic_key = ? AND seq = 1", epicKey);
    const number = (id: string) => Number(id.slice(id.lastIndexOf("~") + 1));
    return rows.map((r) => r.clause_id).sort((a, b) => number(a) - number(b));
  },

  async loadHistory(clauseId) {
    const [events, firings, checks] = await Promise.all([
      select<EventRow>("SELECT * FROM clause_event WHERE clause_id = ? ORDER BY seq", clauseId),
      select<{ condition_id: string; crossing: number | string; fired_at: string; reading: string }>(
        "SELECT condition_id, crossing, fired_at, reading FROM firing WHERE clause_id = ?",
        clauseId,
      ),
      select<{ check_day: string; checked_at: string; readings: string }>(
        "SELECT check_day, checked_at, readings FROM check_result WHERE clause_id = ? ORDER BY check_day",
        clauseId,
      ),
    ]);
    if (events.length === 0) return undefined;
    return {
      clauseId,
      events: events.map(toEvent),
      firings: firings.map((f) => ({ conditionId: f.condition_id, crossing: Number(f.crossing), firedAt: f.fired_at, reading: JSON.parse(f.reading) as Reading })),
      checks: checks.map((c) => ({ checkDay: c.check_day, checkedAt: c.checked_at, readings: JSON.parse(c.readings) as Reading[] })),
    };
  },

  async appendEvent(clauseId, event) {
    const changed = await write(
      `INSERT IGNORE INTO clause_event (clause_id, seq, kind, epic_key, project_key, team, actor, reason, body, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      clauseId,
      event.seq,
      event.kind,
      event.kind === "seal" ? event.epicKey : epicKeyOf(clauseId),
      event.kind === "seal" ? event.projectKey : null,
      event.kind === "seal" ? event.team : null,
      event.by,
      event.kind === "seal" ? null : event.reason,
      JSON.stringify(bodyOf(event)),
      event.at,
    );
    return changed === 1;
  },

  async addFiring(clauseId, firing) {
    const changed = await write(
      "INSERT IGNORE INTO firing (clause_id, condition_id, crossing, fired_at, reading) VALUES (?, ?, ?, ?, ?)",
      clauseId,
      firing.conditionId,
      firing.crossing,
      firing.firedAt,
      JSON.stringify(firing.reading),
    );
    return changed === 1;
  },

  async saveCheck(clauseId, check) {
    await write(
      `INSERT INTO check_result (clause_id, check_day, checked_at, readings) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE checked_at = VALUES(checked_at), readings = VALUES(readings)`,
      clauseId,
      check.checkDay,
      check.checkedAt,
      JSON.stringify(check.readings),
    );
  },

  async allClauseIds() {
    return (await select<{ clause_id: string }>("SELECT clause_id FROM clause_event WHERE seq = 1")).map((r) => r.clause_id);
  },

  async openClauseIds() {
    const rows = await select<{ clause_id: string }>(
      `SELECT e.clause_id FROM clause_event e
       WHERE e.seq = 1 AND NOT EXISTS (SELECT 1 FROM clause_event s WHERE s.clause_id = e.clause_id AND s.kind = 'stop')`,
    );
    return rows.map((r) => r.clause_id);
  },

  async claimNotice(clauseId, notice, now, staleBefore) {
    const key = [clauseId, notice.conditionId, notice.crossing, notice.kind] as const;
    const claimed = await write("INSERT IGNORE INTO notice (clause_id, condition_id, crossing, kind, claimed_at) VALUES (?, ?, ?, ?, ?)", ...key, now);
    if (claimed === 1) return true;
    // A claim whose post never happened: take it over, and only one taker wins the update.
    const retaken = await write(
      `UPDATE notice SET claimed_at = ?
       WHERE clause_id = ? AND condition_id = ? AND crossing = ? AND kind = ? AND posted_at IS NULL AND claimed_at < ?`,
      now,
      ...key,
      staleBefore,
    );
    return retaken === 1;
  },

  async markNoticePosted(clauseId, notice, commentId, now) {
    await write(
      "UPDATE notice SET comment_id = ?, posted_at = ? WHERE clause_id = ? AND condition_id = ? AND crossing = ? AND kind = ?",
      commentId,
      now,
      clauseId,
      notice.conditionId,
      notice.crossing,
      notice.kind,
    );
  },
};

function bodyOf(event: ClauseEvent): EventBody {
  switch (event.kind) {
    case "seal":
      return { conditions: event.conditions, baseline: event.baseline };
    case "amend":
      return { conditions: event.conditions };
    default:
      return { firingId: event.firingId, ...(event.lookAgainAt === undefined ? {} : { lookAgainAt: event.lookAgainAt }) };
  }
}

function toEvent(row: EventRow): ClauseEvent {
  const base = { seq: Number(row.seq), at: row.occurred_at, by: row.actor };
  const body = JSON.parse(row.body) as EventBody;
  if (row.kind === "seal") {
    return { ...base, kind: "seal", epicKey: row.epic_key, projectKey: row.project_key ?? "", team: row.team ?? "", conditions: body.conditions ?? [], baseline: body.baseline ?? { childCount: 0, sealedAt: row.occurred_at } };
  }
  if (row.kind === "amend") return { ...base, kind: "amend", reason: row.reason ?? "", conditions: body.conditions ?? [] };
  if (ANSWER_KINDS.includes(row.kind)) {
    return {
      ...base,
      kind: row.kind as AnswerKind,
      reason: row.reason ?? "",
      firingId: body.firingId ?? "",
      ...(body.lookAgainAt === undefined ? {} : { lookAgainAt: body.lookAgainAt }),
    };
  }
  throw new Error(`Clause ${row.clause_id} has an event of unknown kind ${row.kind}`);
}
