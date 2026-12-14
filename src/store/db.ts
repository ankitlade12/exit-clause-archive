/** Forge SQL access: one place that owns the schema. Migrations run lazily before the first query of an invocation. */
import { migrationRunner, sql, type UpdateQueryResponse } from "@forge/sql";

const MIGRATIONS: ReadonlyArray<readonly [name: string, statement: string]> = [
  [
    "v001_create_draft",
    `CREATE TABLE IF NOT EXISTS draft (
      epic_key VARCHAR(64) PRIMARY KEY,
      conditions TEXT NOT NULL,
      updated_by VARCHAR(128) NOT NULL,
      updated_at VARCHAR(32) NOT NULL
    )`,
  ],
  [
    "v002_create_clause_event",
    `CREATE TABLE IF NOT EXISTS clause_event (
      clause_id VARCHAR(80) NOT NULL,
      seq INT NOT NULL,
      kind VARCHAR(16) NOT NULL,
      epic_key VARCHAR(64) NOT NULL,
      project_key VARCHAR(64) NULL,
      team VARCHAR(255) NULL,
      actor VARCHAR(128) NOT NULL,
      reason TEXT NULL,
      body TEXT NOT NULL,
      occurred_at VARCHAR(32) NOT NULL,
      PRIMARY KEY (clause_id, seq),
      KEY clause_event_epic (epic_key)
    )`,
  ],
  [
    "v003_create_firing",
    `CREATE TABLE IF NOT EXISTS firing (
      clause_id VARCHAR(80) NOT NULL,
      condition_id VARCHAR(32) NOT NULL,
      crossing INT NOT NULL,
      fired_at VARCHAR(32) NOT NULL,
      reading TEXT NOT NULL,
      PRIMARY KEY (clause_id, condition_id, crossing)
    )`,
  ],
  [
    "v004_create_check_result",
    `CREATE TABLE IF NOT EXISTS check_result (
      clause_id VARCHAR(80) NOT NULL,
      check_day VARCHAR(10) NOT NULL,
      checked_at VARCHAR(32) NOT NULL,
      readings TEXT NOT NULL,
      PRIMARY KEY (clause_id, check_day)
    )`,
  ],
  [
    "v005_create_notice",
    `CREATE TABLE IF NOT EXISTS notice (
      clause_id VARCHAR(80) NOT NULL,
      condition_id VARCHAR(32) NOT NULL,
      crossing INT NOT NULL,
      kind VARCHAR(16) NOT NULL,
      comment_id VARCHAR(32) NULL,
      claimed_at VARCHAR(32) NOT NULL,
      posted_at VARCHAR(32) NULL,
      PRIMARY KEY (clause_id, condition_id, crossing, kind)
    )`,
  ],
  [
    "v006_create_sample_state",
    `CREATE TABLE IF NOT EXISTS sample_state (
      id INT PRIMARY KEY,
      state TEXT NOT NULL
    )`,
  ],
  [
    "v007_create_sample_job",
    `CREATE TABLE IF NOT EXISTS sample_job (
      id INT PRIMARY KEY,
      kind VARCHAR(16) NULL,
      started_at VARCHAR(32) NULL,
      error TEXT NULL
    )`,
  ],
];

let ready: Promise<void> | undefined;

/** Apply any missing migrations once per warm function instance. Idempotent. */
export function ensureSchema(): Promise<void> {
  ready ??= MIGRATIONS.reduce((runner, [name, statement]) => runner.enqueue(name, statement), migrationRunner)
    .run()
    .then(() => undefined)
    .catch((error: unknown) => {
      ready = undefined;
      throw error;
    });
  return ready;
}

export async function select<Row>(statement: string, ...params: unknown[]): Promise<Row[]> {
  await ensureSchema();
  const { rows } = await sql.prepare<Row>(statement).bindParams(...params).execute();
  return Array.isArray(rows) ? rows : [];
}

/** Returns the number of rows changed: 0 when `INSERT IGNORE` met an existing key. */
export async function write(statement: string, ...params: unknown[]): Promise<number> {
  await ensureSchema();
  const { rows } = await sql.prepare<UpdateQueryResponse>(statement).bindParams(...params).execute();
  return rows.affectedRows;
}
