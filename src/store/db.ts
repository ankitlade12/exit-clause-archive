/** Forge SQL access: one place that owns the schema. Migrations run lazily before the first query of an invocation. */
import { migrationRunner, sql } from "@forge/sql";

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

export async function write(statement: string, ...params: unknown[]): Promise<void> {
  await ensureSchema();
  await sql.prepare(statement).bindParams(...params).execute();
}
