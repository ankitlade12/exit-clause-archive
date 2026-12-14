import type { Condition } from "../domain/condition";
import { select, write } from "./db";

export async function loadDraft(epicKey: string): Promise<readonly Condition[]> {
  const rows = await select<{ conditions: string }>("SELECT conditions FROM draft WHERE epic_key = ?", epicKey);
  const row = rows[0];
  return row === undefined ? [] : (JSON.parse(row.conditions) as Condition[]);
}

/** Drafts are freely editable until the seal, so a draft is one upserted row per epic. */
export async function saveDraft(epicKey: string, conditions: readonly Condition[], by: string, at: string): Promise<void> {
  await write(
    `INSERT INTO draft (epic_key, conditions, updated_by, updated_at) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE conditions = VALUES(conditions), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
    epicKey,
    JSON.stringify(conditions),
    by,
    at,
  );
}
