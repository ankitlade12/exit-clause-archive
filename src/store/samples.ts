/** The sample state and the sample job slot: one row each, the named exceptions to insert-only storage (ADR 0008). */
import type { SampleJobKind, SampleState, SampleStore } from "../app/sample";
import { select, write } from "./db";

const ROW = 1;

export const sqlSampleStore: SampleStore = {
  async loadSample() {
    const [row] = await select<{ state: string }>("SELECT state FROM sample_state WHERE id = ?", ROW);
    return row === undefined ? undefined : (JSON.parse(row.state) as SampleState);
  },

  async saveSample(state) {
    await write("INSERT INTO sample_state (id, state) VALUES (?, ?) ON DUPLICATE KEY UPDATE state = VALUES(state)", ROW, JSON.stringify(state));
  },

  async deleteSample() {
    await write("DELETE FROM sample_state WHERE id = ?", ROW);
  },

  async claimJob(kind, now, staleBefore) {
    if ((await write("INSERT IGNORE INTO sample_job (id, kind, started_at) VALUES (?, ?, ?)", ROW, kind, now)) === 1) return true;
    const claimed = await write(
      "UPDATE sample_job SET kind = ?, started_at = ?, error = NULL WHERE id = ? AND (kind IS NULL OR started_at < ?)",
      kind,
      now,
      ROW,
      staleBefore,
    );
    return claimed === 1;
  },

  async finishJob(error) {
    await write("UPDATE sample_job SET kind = NULL, started_at = NULL, error = ? WHERE id = ?", error, ROW);
  },

  async job() {
    const [row] = await select<{ kind: string | null; error: string | null }>("SELECT kind, error FROM sample_job WHERE id = ?", ROW);
    return { running: (row?.kind ?? null) as SampleJobKind | null, error: row?.error ?? null };
  },
};
