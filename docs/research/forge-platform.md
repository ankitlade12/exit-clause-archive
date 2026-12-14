# Forge platform research for Exit Clause

Access date for every source below: 2026-12-14. Written to settle the PRD's open question ("Forge SQL or key value storage for clause snapshots?") and to check the other platform facts the architecture rests on.

How to read this note:

- Every factual claim has a URL and an exact quote. Text marked "Inference:" is mine, not Atlassian's.
- "Page date" is the last-updated date in the page's own metadata. `[pre-mid-2026]` marks a page dated before 2026-07-01; `[old]` marks one dated before 2026-01-01. Flagged pages are cited only where nothing newer exists, or to show a conflict.
- Method: read-only HTTP GETs of public pages, the public Jira OpenAPI file and the npm registry (including the published `@forge/*` tarballs, unpacked in a scratch folder and not installed), plus reads of the project's own PRD, glossary, ADRs, manifest and source files, and one local `--version` run of the project's own Forge CLI. No accounts, sign-ins, installs or posts.
- Changelogs: the Forge and Jira platform changelog pages load their entries from a public JSON service (`https://dac-changelogs.services.atlassian.com/changes?apiGroups=...`, the address the pages' own scripts use; the `/gateway/api/dac-changelogs` route on the docs site returns HTTP 401). Entries are cited by CHANGE key with the page URL plus `#CHANGE-n`, and each quote was checked against the downloaded text.
- Quotes: every double-quoted passage was machine-checked against the saved source text (whitespace, quote marks, dashes and Markdown marks ignored). Text in code spans, the local CLI output in Q7 and my own labels are not source quotes.

## Sources

Forge docs, all under `https://developer.atlassian.com/platform/forge/`:

| Path | Page date | Flag |
|---|---|---|
| `storage/` | 2026-12-10 | |
| `storage-reference/` | 2026-12-09 | |
| `storage-reference/sql/` | 2026-11-25 | |
| `storage-reference/sql-api-schema/` | 2026-05-15 | pre-mid-2026 |
| `storage-reference/sql-query-policy/` | 2026-06-17 | pre-mid-2026 |
| `storage-reference/sql-data-types/` | 2026-07-14 | |
| `storage-reference/sql-migration-guide/` | 2025-03-03 | old |
| `manifest-reference/modules/sql/` | 2026-01-13 | pre-mid-2026 |
| `storage-reference/kvs/` | 2026-11-25 | |
| `storage-reference/kvs-transactions/` | 2026-09-28 | |
| `storage-reference/entities/` | 2026-11-25 | |
| `storage-reference/entities-manifest/` | 2026-05-19 | pre-mid-2026 |
| `storage-reference/entities-api-query/` | 2026-08-21 | |
| `storage-reference/entities-transactions/` | 2026-09-28 | |
| `limits-kvs-ce/` | 2026-09-28 | |
| `forge-platform-pricing/` | 2026-11-17 | |
| `developer-space/billing-for-developer-spaces/` | 2026-08-25 | |
| `data-residency/` | 2026-09-28 | |
| `manifest-reference/modules/scheduled-trigger/` | 2026-06-17 | pre-mid-2026 |
| `add-scheduled-trigger/` | 2026-05-22 | pre-mid-2026 |
| `function-reference/scheduled-trigger/` | 2025-02-07 | old |
| `limits-scheduled-trigger/` | 2025-12-01 | old |
| `runtime-reference/async-events-api/` | 2026-09-01 | |
| `limits-async-events/` | 2026-02-26 | pre-mid-2026 |
| `manifest-reference/modules/function/` | 2026-09-11 | |
| `function-reference/nodejs-runtime/` | 2026-12-11 | |
| `limits-invocation/` | 2026-12-09 | |
| `events-reference/life-cycle/` | 2026-04-07 | pre-mid-2026 |
| `events-reference/jira/` | 2026-11-13 | |
| `manifest-reference/modules/jira-issue-panel/` | 2026-10-09 | |
| `manifest-reference/modules/jira-issue-context/` | 2026-10-09 | |
| `manifest-reference/modules/jira-issue-glance/` | 2026-05-06 | pre-mid-2026 |
| `manifest-reference/display-conditions/` | 2026-12-01 | |
| `manifest-reference/display-conditions/jira/` | 2026-09-30 | |
| `manifest-reference/modules/jira-project-page/` | 2026-09-22 | |
| `manifest-reference/modules/jira-global-page/` | 2026-11-05 | |
| `jira-full-page-modules/` | 2026-10-15 | |
| `ui-kit/` | 2026-11-19 | |
| `ui-kit/components/` | 2026-12-10 | |
| `ui-kit/components/modal/` | 2026-06-19 | pre-mid-2026 |
| `ui-kit/components/progress-bar/` | 2024-01-29 | old |
| `extend-ui-with-custom-options/` | 2026-05-21 | pre-mid-2026 |
| `apis-reference/fetch-api-product.requestjira/` | 2024-11-08 | old |
| `manifest-reference/permissions/` | 2026-09-16 | |
| `cli-reference/` | 2026-11-20 | |
| `cli-reference/install/` | 2026-12-07 | |
| `cli-reference/eligibility/` | 2026-12-07 | |
| `cli-reference/storage/` | 2026-12-07 | |
| `getting-started/` | 2026-11-26 | |
| `manifest-reference/` | 2026-12-09 | |
| `tunneling/` | 2026-12-04 | |
| `distribute-your-apps/` | 2026-10-30 | |
| `staging-and-production-apps/` | 2026-12-02 | |
| `deployment-time-to-live/` | 2026-12-02 | |
| `provision-a-demo-development-site/` | 2026-08-14 | |
| `runtime-egress-permissions/` | 2026-10-07 | |
| `runs-on-atlassian/` | 2026-08-24 | |

Also read, with nothing quoted from them: `storage-reference/sql-api/` (2026-06-17, pre-mid-2026) and `environments-and-versions/` (2026-12-02).

Jira docs and specification:

- Jira Cloud REST API v3 OpenAPI file, `https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json`, version string `1001.0.0-SNAPSHOT-3a6bfb9ad46b0eafc8a6203b2f1951b8dc56e9f1`. This is the machine-readable source of `https://developer.atlassian.com/cloud/jira/platform/rest/v3/`. It has no per-page date.
- `https://developer.atlassian.com/cloud/jira/platform/jira-entity-properties/` (2026-12-13)
- `https://developer.atlassian.com/cloud/jira/platform/rate-limiting/` (2026-12-13)
- `https://developer.atlassian.com/cloud/jira/platform/search-and-reconcile/` (2026-12-13)
- `https://developer.atlassian.com/cloud/jira/platform/deprecation-notice-issue-reparenting-changelogs/` (2026-12-13)
- Forge changelog, `https://developer.atlassian.com/platform/forge/changelog/` (page dated 2026-12-14), and Jira Cloud Platform changelog, `https://developer.atlassian.com/cloud/jira/platform/changelog/` (page dated 2026-12-11), entries cited as CHANGE-n
- `https://support.atlassian.com/jira-software-cloud/docs/jql-fields/` (Atlassian Support, no date shown)
- `https://support.atlassian.com/jira/kb/update-resolved-date-for-the-resolved-issues-in-jira-cloud/` (Atlassian Support, "Updated on September 24, 2026")

Community threads on `https://community.developer.atlassian.com/t/<id>` (posts labelled staff are by Atlassian staff; the rest are by other developers):

- 102177, scheduled trigger stalls for about 36 hours (2026-08-14; staff reply 2026-08-17)
- 102728, unawaited promises and scheduled triggers (2026-09-17; staff reply 2026-09-21)
- 95047, Forge SQL atomic transactions (2025-09-04; staff replies 2025-09-05) `[old]`
- 60223, updating `resolutiondate` (2022-07; staff replies 2022-07-28) `[old]`
- 78533, installation link needs a production deploy (2024-03; staff reply) `[old]`
- 65238 and 75628, installing the Forge CLI outside a global install (2023; staff) `[old]`
- 54048, epic link replaced by `parent` (2021-11; staff announcement) `[old]`

Other:

- Atlassian Developer status feed, `https://developer.status.atlassian.com/history.atom` (25 latest incidents, June to December 2026), and the four incident pages cited in Q3.
- Codegeist 2026 official rules, `https://codegeist2026.devpost.com/rules`.
- Project files, read on 2026-12-14 at about 02:20 local time: `docs/prd.md`, `GLOSSARY.md`, `docs/adr/0001` to `0008`, `manifest.yml`, `package.json`, `mise.toml`, `tsconfig.json`, `src/store/db.ts` and `node_modules/@forge/cli/package.json`.
- npm registry metadata and tarballs for `@forge/cli` 16.1.0, `@forge/sql` 4.0.12, `@forge/kvs` 2.1.4, `@forge/events` 3.0.12, `@forge/react` 12.6.1, `@forge/api` 8.6.0, `@forge/resolver` 2.0.2 and `@forge/bridge` 7.5.0 (all published 2026-12-07 except `@forge/resolver`, 2026-10-26).

## Q1. Forge SQL, key-value store and custom entities

**Answer.** All three hosted stores are available to a Jira app on commercial cloud, keep one isolated copy per installation, are data-residency-enabled, and bill by use above a per-app free allowance. Only Forge SQL can aggregate (GROUP BY, JOIN). SQL takes one statement per call, has no documented multi-statement transaction, and needs its schema applied after install. KVS and custom entities have 25-operation transactions (conditional only for entities) but no aggregation, and an entity index build blocks installs for at least 5 minutes.

### Evidence

Availability and shape

- "This feature is currently unsupported in Atlassian Government Cloud (AGC) apps." ([Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/), 2026-11-25). Inference: commercial cloud is not excluded.
- "Forge SQL provisions a single database instance per installation." (same page)
- "Forge SQL is based on a MYSQL-compliant, distributed SQL database." and "Forge SQL is currently based on a self-hosted TiDB implementation" and "We recommend that you avoid designing applications with TiDb-specific functionality." (same page)
- "Foreign keys are not supported. You can still perform `JOIN` operations, but `DELETE` operations will not be cascaded." and "Each SQL statement can only contain a single query." (same page)
- Release phase: "Forge SQL is now generally available." ([CHANGE-2537](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-2537), 2025-05-15, `[old]`). The SQL reference page (2026-11-25) carries no EAP or Preview label, and later entries show it is still being changed (DATETIME handling, below; "Forge SQL query monitoring", [CHANGE-3254](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3254), 2026-06-17). The labelled storage item is local storage: "Local storage mocks are an Early Access Program (EAP) feature." ([Storage](https://developer.atlassian.com/platform/forge/storage/), 2026-12-10), which needs Docker and CLI 16.0.0 or newer.
- The overview table lists the intended use of each store: KVS "User preferences, app configuration, simple data storage"; custom entities "Complex data structures, queryable data, relationships between entities"; SQL "Complex data models, relationships, transactions, advanced queries". (same Storage page)
- KVS needs a scope: "Using the `@forge/kvs` package requires the `storage:app` scope in your manifest file" ([KVS](https://developer.atlassian.com/platform/forge/storage-reference/kvs/), 2026-11-25). SQL does not: "the `storage:app` scope enables KVS, Secret Store, and Custom Entity Store, and a `modules.sql` entry enables Forge SQL." ([CLI storage command](https://developer.atlassian.com/platform/forge/cli-reference/storage/), 2026-12-07).
- Use `@forge/kvs`, not the old `storage` import: "If your app currently uses the legacy `storage` module from `@forge/api`, see Migrating to `@forge/kvs` from legacy storage." ([Storage reference](https://developer.atlassian.com/platform/forge/storage-reference/), 2026-12-09). The changelog says the import is gone: "Removal of legacy storage module from @forge/api package" ([CHANGE-3252](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3252), 2026-06-22).
- Adding `storage:app` later costs an admin approval: "When a new app version adds storage:app, the upgrade requires site admin approval and can't be applied through bulk upgrade." ([CHANGE-3206](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3206), 2026-05-05). Inference: a design that uses only Forge SQL needs no `storage:app` scope, so no such approval; if KVS or entities are added later, add the scope in the first production version.

Limits, per installation

| Limit | Forge SQL | KVS and custom entities |
|---|---|---|
| Total data | 1 GiB production, 256 MiB staging, 128 MiB development or custom | no total cap stated on the limits page |
| Request rate | 150 DML per second, 25 DDL per minute | 1000 per second, 4000 reads and 4000 writes per minute (10 KB units) |
| Size | 6 MiB per row, 1 MiB request, 4 MiB response | 240 KiB per value, 500-character key, depth 31 |
| Time | SELECT 5 s, INSERT/UPDATE/DELETE 10 s, DDL 20 s | not stated |
| Structure | 200 tables, no foreign keys, one statement per call | 20 entities per app, 7 custom indexes and 50 attributes per entity |
| Transactions | none documented (see below) | 25 operations, 4 MB, each key once |

- SQL: "1 GiB (production installs)", "128 MiB (development or custom environment installs)", "DML Requests per second (RPS)", "Per-connection timeout for `SELECT` queries" ([Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/), 2026-11-25).
- KVS and entities: "Request rate (RPS)", "Value size", "An app can have a maximum of 20 entities", "Each entity can have a maximum of 7 custom indexes and 50 attributes" ([KVS and custom entity limits](https://developer.atlassian.com/platform/forge/limits-kvs-ce/), 2026-09-28).
- Entity queries page results: "Every complex query returns up to 10 values by default. You can increase this to a maximum of 100" ([Complex query](https://developer.atlassian.com/platform/forge/storage-reference/entities-api-query/), 2026-08-21), and "In addition, the `and` and `or` methods are _in-memory_ filters." (same page)
- Neither the KVS nor the entity pages document aggregation. A text search of the saved KVS, entity, query and limits pages for "aggregat", "group by" and "count(" found nothing, and the `@forge/kvs` 2.1.4 `QueryBuilder` interface has only `where`, `cursor`, `limit`, `getMany` and `getOne`; the entity query builder adds `index` and the `and`/`or` filters, with no count or aggregate method (files `package/out/interfaces/query.d.ts` and `package/out/entity-query.d.ts` in `https://registry.npmjs.org/@forge/kvs/-/kvs-2.1.4.tgz`).

Migrations and schema change

- SQL needs a schema from the first minute: "your app’s database schema needs to be applied as soon as the app is installed" ([Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/), 2026-11-25).
- The runner: "When using the `migrationRunner` SDK, your app should only have one `migrationRunner` invocation." and "We recommend orchestrating schema updates through an async event consumer. The async event handler provides a maximum runtime of 15 minutes, compared to the 55-second standard function timeout." ([Manage database schemas](https://developer.atlassian.com/platform/forge/storage-reference/sql-api-schema/), 2026-05-15, `[pre-mid-2026]`)
- Install-time wiring recommended on that page: a consumer on queue `schema-migration-queue` calling a function with `timeoutSeconds: 900`, and a trigger on `avi:forge:installed:app` and `avi:forge:upgraded:app`. "`avi:forge:upgraded:app` is sent only when the app is upgraded to a new major version." (same page). The scheduled-trigger alternative leaves a gap: "it is possible for customers to have your app already installed, without the database schema applied yet." and "Forge SQL will check each app installation hourly if there are any failed or pending DDL functions (tracking them based on their `operationName`). Forge SQL will run pending DDL functions and re-run failed ones." (same page, under the scheduled-trigger approach; the page does not say whether the hourly check also covers the consumer approach)
- Retries and a conflicting timeout: "If the consumer function returns an error, the async events API will retry the event within the retention window." The page also says to wrap `migrationRunner.run()` in a retry loop "with a 60-second timeout", because the 25 DDL per minute limit causes transient failures, and to throw once that window ends so the event is retried (Manage database schemas, above). On the scheduled-trigger route it says "Scheduled trigger functions are subject to the standard 55-second function timeout.", which disagrees with the 900 s `timeoutSeconds` on the trigger module page (Q3). Inference: the consumer route avoids the question.
- The package API: `@forge/sql` 4.0.12 exports `sql` (`prepare`, `executeRaw`, `executeDDL`) and `migrationRunner` (`enqueue`, `list`, `run`); its README shows `migrationRunner.enqueue(...).run()` (files `package/README.md`, `package/out/sql.d.ts`, `package/out/migration.d.ts` in `https://registry.npmjs.org/@forge/sql/-/sql-4.0.12.tgz`).
- Adding SQL later is expensive: "You can only define this module once per app." and "Adding the sql module to your manifest will trigger a major version upgrade." ([SQL module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/sql/), 2026-01-13, `[pre-mid-2026]`). Also: "If you add Forge SQL to an existing app, admins of that app's current installations must review and consent before updating." ([Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/), 2026-11-25)
- Schema hygiene: "Make every DDL statement idempotent (for example, use `CREATE TABLE IF NOT EXISTS` and `DROP TABLE IF EXISTS`) so that retries and re-runs are safe." and "Avoid destructive changes to your SQL database, as these risk breaking compatibility between database schema versions." and "Avoid using `AUTO_INCREMENT` fields in your tables" (Manage database schemas, above), whose stated reason is hotspots "when used on databases with very large datasets". The page recommends `AUTO_RANDOM(S,R)` or UUIDs stored as `BINARY(16)`; binary columns are hidden in the console viewer ([Forge SQL data types](https://developer.atlassian.com/platform/forge/storage-reference/sql-data-types/), 2026-07-14: "Binary types are hidden in the Forge SQL schema viewer.").
- Column types: "JSON data types may not be supported in future versions of Forge SQL. We recommend storing JSON as a `TEXT` or `VARCHAR` column and serialising/deserialising in your app code instead." and "Because Forge SQL returns date and time values as strings, you must parse them in your app code." ([Forge SQL data types](https://developer.atlassian.com/platform/forge/storage-reference/sql-data-types/), 2026-07-14). `BIGINT` also comes back as a string. For `DATETIME`: "If your Forge app reads DATETIME values from Forge SQL and parses the returned string, verify that your parsing logic handles the full YYYY-MM-DD HH:MM:SS format." ([CHANGE-3234](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3234), 2026-05-21). Inference: storing timestamps as ISO-8601 text avoids that class of change.
- Maintenance: a 2025 notice said "control plane operations (such as fresh installations or upgrade of an app that uses SQL capability) may fail intermittently" during a SQL cluster maintenance window, while "Data plane operations such as SQL queries will continue to work as normal." ([CHANGE-2431](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-2431), 2025-03-21, `[old]`). Inference: a judge who installs during such a window may see a failed install or a missing schema; the install guide should say to retry.
- Console visibility: table contents are shown only for "development, custom, or staging environment", and `TEXT`, `JSON`, `BINARY` columns are hidden in that viewer (Manage database schemas, above).
- Entities have no schema step but are hard to undo: "Once you've deployed your app, any entities or attributes included in your manifest can no longer be deleted." and "The indexing process's duration scales with your data set's size, from a minimum of 5 minutes for small data sets." and "Until the indexing process completes, you won't be able to install your app on any sites." and "Indexes that have already been included in deployments to `staging` and `production` can no longer be deleted" ([Custom entities manifest](https://developer.atlassian.com/platform/forge/storage-reference/entities-manifest/), 2026-05-19, `[pre-mid-2026]`).
- KVS needs no declaration. Inference: it has no schema to migrate.

Transactions

- SQL, documented: "Transactions are not yet supported." ([Migrating to Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql-migration-guide/), 2025-03-03, `[old]`).
- SQL, staff, 2025-09-05 ([thread 95047](https://community.developer.atlassian.com/t/95047), `[old]`): "Unfortunately, as per this documentation Forge SQL Implementation, transactions are not yet supported." and, from a second staff member, "we have plans to support atomic (multi) statement execution in a batch."
- SQL, now: "Each call to the Forge SQL API must contain only one statement." ([Query policy](https://developer.atlassian.com/platform/forge/storage-reference/sql-query-policy/), 2026-06-17, `[pre-mid-2026]`). The same page lists `SET autocommit` among the SET statements that are not permitted. The 4.0.12 package exposes no transaction or batch method (types above).
- Conflict: the Storage overview (2026-12-10) names "transactions" as an ideal use of SQL, but no SQL reference page documents one. Treat transactions as unavailable until tested (Open question 1).
- KVS and entities: "Each transaction can contain a maximum of 25 operations." and "Each key can only be used once in a transaction." and "Each transaction is limited to a payload size of 4MB." ([KVS transactions](https://developer.atlassian.com/platform/forge/storage-reference/kvs-transactions/), 2026-09-28). KVS transactions are unconditional: the page's example uses only `set` and `delete`, and it promises only "ensuring that all operations are either committed or rolled back together". Entity transactions are conditional: "ensuring that all operations are either committed if all conditions are met or rolled back together." ([Entity transactions](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/), 2026-09-28)
- Single key: "Writes to individual keys are atomic. Values are either updated in full or not at all." ([KVS](https://developer.atlassian.com/platform/forge/storage-reference/kvs/), 2026-11-25)
- Reads: "The `kvs.query` method used by the Key-Value Store is eventually consistent. This means that the method returns data that may be slightly out of date." and "The `kvs.get` method, on the other hand, is strictly consistent." (same page). Entities behave the same way ([Custom Entity Store](https://developer.atlassian.com/platform/forge/storage-reference/entities/), 2026-11-25).

Pricing (consumption model)

| Capability | Free per app per month | Overage |
|---|---|---|
| Functions, duration | 200,000 GB-seconds | $0.000025 per GB-second |
| KVS reads | 0.1 GB | $0.055 per GB |
| KVS writes | 0.1 GB | $1.090 per GB |
| SQL compute duration | 1 hr | $0.143 per hr |
| SQL compute requests | 100,000 requests | $1.929 per 1M requests |
| SQL data stored | 730 GB-hours | $0.00076850 per GB-hour |
| Logs, writes | 1 GB | $1.005 per GB |
| LLM input and output | 0 credits | credits |

- Source: [Forge platform pricing](https://developer.atlassian.com/platform/forge/forge-platform-pricing/), 2026-11-17. "The free usage allowance is per app, per month." and "Usage will be measured across all environments which include production, staging, development and all custom development environments."
- "Billing starts on January 1, 2026." and "Once pricing takes effect, you’ll need to provide billing details to continue using Forge." (same page). The newer billing page says otherwise for small apps: "No payment is required." when "the combined usage of all apps in your Developer Space stays within the free threshold" ([Billing and payments](https://developer.atlassian.com/platform/forge/developer-space/billing-for-developer-spaces/), 2026-08-25). Over the threshold with no payment method, "App enforcement actions will apply to all apps in the Developer Space" after a 14-day pre-dunning period (same page). Which statement governs a hackathon app is Open question 11. The changelog adds: "Forge platform pricing is now in effect for Forge apps." ([CHANGE-2995](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-2995), 2026-01-01), and "Asynchronous Forge app invocations will be billable starting 1st July 2026" ([CHANGE-3120](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3120), 2026-03-26), which covers scheduled triggers and async events.
- "KVS reads and writes are billable above the free monthly allowance, and writes are significantly more expensive than reads." ([KVS](https://developer.atlassian.com/platform/forge/storage-reference/kvs/), 2026-11-25)

Data residency, isolation, retention

- "Every persistent Forge hosted storage capability is data residency-enabled: the Key-Value Store, the Custom Entity Store, Forge SQL, and the Forge Object Store." ([Data residency](https://developer.atlassian.com/platform/forge/data-residency/), 2026-09-28)
- "Automatically scope data per installation to ensure tenant safety." and "Keep data in the location of the host Atlassian app, so your app inherits data residency without extra configuration." ([Storage reference](https://developer.atlassian.com/platform/forge/storage-reference/), 2026-12-09)
- "An app can only access its data for the same environment." ([Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/), 2026-11-25). Development and production data are separate.
- "Data is retained for 28 days after the original installation is uninstalled" and "Reinstalling an app creates a distinct installation and does not automatically restore data from the previous installation." (Storage reference, above). A judge's fresh install starts with empty storage.
- Backups: "App databases provisioned and managed via Forge SQL are backed up periodically." (Forge SQL, above) and "The Atlassian Cloud backs up the entire hosted storage for disaster recovery." ([KVS and custom entity limits](https://developer.atlassian.com/platform/forge/limits-kvs-ce/), 2026-09-28)

Fit to the three Exit Clause workloads (Inference, built on the facts above)

| Workload | Forge SQL | KVS or custom entities |
|---|---|---|
| Append-only amendment log | insert-only table, ordered by a sequence column, no UPDATE or DELETE | one key per amendment written with a conditional transaction; list by key prefix with an eventually consistent query |
| Per-epic clause with baseline snapshot | one row; snapshot as `TEXT` (6 MiB row limit) | one value; 240 KiB limit |
| Ledger grouped by team and project | one `GROUP BY` query | no aggregation: read every clause (10 to 100 per page) and group in code, or maintain counters |

### Implications for Exit Clause

SQL is the only store that answers the ledger in one query, and an insert-only event log needs no UPDATE, DELETE or transaction, so SQL's missing transactions cost little; the price is that the `sql` module must be in the very first production deploy and the schema must be ready when a judge's install lands. Details and the fallback are under "Recommendation: storage".

## Q2. Jira entity properties as an alternative store

**Answer.** Possible, but unsuitable for sealed data: any user who can edit the entity, and any app, can read and rewrite a property through REST; values are capped at 32,768 bytes; there is no concurrency control and no aggregation.

### Evidence

- "Users can access entity and app properties using the REST APIs. For this reason, never store user personal data, any sensitive data or configuration information using entity properties or app properties." ([Jira entity properties](https://developer.atlassian.com/cloud/jira/platform/jira-entity-properties/), 2026-12-13)
- "Entity properties can be modified by all users that have permission to edit the entity. For example, any user who can update an issue can also update an entity property stored on that issue." and "Entity properties can be modified by all apps in the system and exist in a global namespace." (same page)
- "There is no mechanism to handle concurrent edits by users to the one property." (same page)
- "The maximum length of an entity property key is 255 bytes." and "The maximum length of an entity property value is 32768 bytes." and "Apps can store an unlimited number of entity properties against an entity." (same page)
- Search: "The Forge module `jira:entityProperty` can also be used to index entity property values" (same page). That makes a property usable in JQL, not aggregable.
- The REST write: `PUT /rest/api/3/issue/{issueIdOrKey}/properties/{propertyKey}`, scope `write:jira-work`, "The maximum length is 32768 characters." ([Jira v3 OpenAPI file](https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json), fetched 2026-12-14)
- New cap on searchable properties: "We are introducing a cap of 1,000 searchable entity properties per issue. This is a shared limit: all apps installed on a site contribute to the same budget." ([CHANGE-3700](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3700), 2026-12-11). The same entry lists what is not changing: "Property value size (32 KB max). Non-searchable properties. Forge per-app limit of 30 JQL searchable EPs."
- Forge app properties are app-only and equally small: `GET`/`PUT`/`DELETE /rest/forge/1/app/properties/{propertyKey}` say "Only Forge apps can make this request. This API can only be accessed using asApp() requests from Forge."; the `PUT` says "The maximum length is 32768 characters." and "For other use cases, use the Storage API." (same OpenAPI file)

### Implications for Exit Clause

Keep the baseline, amendments and answers out of entity properties, because a tampered "sealed" baseline defeats the product's point. At most, a non-authoritative marker (for example "has a clause") could live there for JQL or display conditions.

## Q3. Scheduled triggers, async events and function timeouts

**Answer.** `scheduledTrigger` accepts `interval: fiveMinute | hour | day | week`, up to 5 per app and only 1 `fiveMinute`; the function can run up to 900 s (default 55 s); there is no user context, no retry on error, and a small chance of duplicate invocations; the first run comes about 5 minutes after deploy and all start times reset whenever any trigger module changes. The docs do not say outright whether triggers run in the development environment; the tutorial implies it and community measurements show they do. A 36-hour silent stall was reported in August 2026 and four 2026 status incidents touched scheduled work, so a daily check needs an on-demand path and a last-check time.

### Evidence

Manifest, intervals, limits ([Scheduled trigger module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/scheduled-trigger/), 2026-06-17, `[pre-mid-2026]`)

```yaml
modules:
  scheduledTrigger:
    - key: example-scheduled-trigger
      function: my-scheduled-function
      interval: hour
  function:
    - key: my-scheduled-function
      handler: index.trigger
      timeoutSeconds: 60
```

- "Each trigger is scheduled to start shortly after it is created, about 5 minutes after app deployment." and "It then runs based on the configured interval `fiveMinute`, `hour`, `day`, or `week`."
- "Apps can declare up to five scheduled triggers in the `manifest.yml` file." Limits page: "Total number of scheduled trigger modules with `fiveMinute` intervals in an app" is 1 ([Scheduled trigger limits](https://developer.atlassian.com/platform/forge/limits-scheduled-trigger/), 2025-12-01, `[old]`).
- "The optional `timeoutSeconds` parameter of the function module specifies the maximum runtime for a scheduled trigger function, enabling it to run longer than the default of 55 seconds. You can specify up to 900 seconds (15 minutes)."
- "Every time any changes are made to any scheduled triggers `module`, all scheduled triggers will be recreated and their start times reset."
- "Scheduled triggers run without a user context, which means the `principal` field of the `context` argument doesn't represent a user. If a function invoked from a scheduled trigger returns a value, it is ignored. If the function throws an error, nothing will happen, and the function invocation will not be retried."
- "invocations will be distributed in batches evenly across the interval specified on any given `module`." and "This is however a consistent distribution, meaning that if an hourly trigger invokes at 1:10 for a particular installation, and at 1:20 for another, those installations will invoke again at 2:10 and 2:20 respectively." The first `day` run on a new install is therefore at an unpredictable time of day.
- "There is a small chance of duplicated invocations, such scenarios should be handled in the apps code by the app developer."
- Tutorial ([Extending your app with a scheduled trigger](https://developer.atlassian.com/platform/forge/add-scheduled-trigger/), 2026-05-22, `[pre-mid-2026]`): "To develop your function, create a temporary web trigger to invoke your function manually while testing." and "No, Forge doesn't support 1-minute intervals." and "Scheduled triggers count toward your app's billable function duration." and "`forge tunnel` is only available in the `development` environment."
- Conflicting older page ([Scheduled triggers function reference](https://developer.atlassian.com/platform/forge/function-reference/scheduled-trigger/), 2025-02-07, `[old]`): "If the response from your app does not follow that structure, the platform records an error with a status code of `424 Failed dependency`." This disagrees with "returns a value, it is ignored". Inference: return nothing and rely on the newer page.

Development environment

- Not stated: no page says outright whether a scheduled trigger fires in the `development` environment. The tutorial above deploys and installs with the default environment, then adds the trigger and says "To make your changes permanent, redeploy your app using the `forge deploy` command.", which implies it works there. The tunnel only handles your own requests: "The tunnel only displays your own requests — not those from other users." ([Tunneling](https://developer.atlassian.com/platform/forge/tunneling/), 2026-12-04). Inference: scheduled runs hit the deployed code, not the tunnel. Whether they run at all in development is Open question 2.
- Measured by a developer, not Atlassian ([thread 102728](https://community.developer.atlassian.com/t/102728), 2026-09-17), nodejs22.x, `fiveMinute` interval, development environment: "Mine first fired seven to nine minutes after the deploy, depending on which of two deploys a couple of minutes apart you count from." and "A missing first firing is not a broken trigger."
- Also measured, development and staging, same app ([thread 102177](https://community.developer.atlassian.com/t/102177), 2026-08-14): "Category: Forge / Scheduled triggers Environments affected: development and staging (same app, both reproduced)". In the thread's clean-install staging timeline, the row "Installed" is at 2026-08-09 13:12:04 and the first "Sweep ran" at 13:27:23, about 15 minutes later for a `fiveMinute` trigger (the thread does not give the deploy time, so this does not contradict "about 5 minutes after app deployment").
- Dev and staging environments get a time to live from 2027-02-01, counted from the last deployment, and the deleted resources include triggers: "Starting February 1, 2027, Forge enforces a time to live (TTL) for all non-production environments." and "Scheduled triggers" are in the list of deleted resources ([Deployment time to live](https://developer.atlassian.com/platform/forge/deployment-time-to-live/), 2026-12-02).

Reliability

- One report, not acknowledged by Atlassian as a defect ([thread 102177](https://community.developer.atlassian.com/t/102177)): "A fiveMinute scheduled trigger ran normally, then stopped invoking with no error, no log line, and no change to the app." and "Roughly 36 hours later the trigger began firing again on its normal cadence, without any deliberate intervention on my side." The staff reply (2026-08-17) is: "Best way forward is to raise a ECOHELP ticket and provide all the information you mentioned including app ID, installation ID and exact invocation IDs privately". A third reply says: "It turned out not all branches in triggers code had awaited “properly” promises."
- Platform incidents in 2026 (status page): 
  - 2026-06-10, "Delays in processing incoming Emails, Work Item notifications, and Scheduled Triggers in Marketplace Apps" ([incident](https://developer.status.atlassian.com/incidents/9k3047bxhzhc)): "Ecosystem app Scheduled Triggers".
  - 2026-08-25, "Scheduled 5 min-triggers not firing for some Apps" ([incident](https://developer.status.atlassian.com/incidents/gch410sjbf3h)): "some Marketplace apps may have experienced scheduled triggers (5-minute intervals) not firing as expected."
  - 2026-10-01, "Job processing and scheduling is degraded affecting multiple Atlassian products" ([incident](https://developer.status.atlassian.com/incidents/2ypy8lwt1prw)): "schedules that do not run as expected".
  - 2026-12-10 to 12-11, "Forge marketplace app performance degradation" ([incident](https://developer.status.atlassian.com/incidents/y8mcfwnfq8h4)): "Affected users may experience errors on Forge invocations and on scheduled triggers."
- Await everything. Staff, 2026-09-21 ([thread 102728](https://community.developer.atlassian.com/t/102728)): "The unawaited promises in Forge functions can continue into the next invocation, and that might be much later." and "But again, please don’t try to run code after your function returns. It almost certainly won’t do what you want." The runtime page says: "Unawaited promises don't necessarily run to completion during the invocation that created them." and "Always `await` asynchronous operations before your handler returns." ([Node.js runtime](https://developer.atlassian.com/platform/forge/function-reference/nodejs-runtime/), 2026-12-11)

Async events and queue ([Async Events API](https://developer.atlassian.com/platform/forge/runtime-reference/async-events-api/), 2026-09-01)

- API: `import { Queue } from '@forge/events'`, `new Queue({ key })`, `queue.push({ body: { ... } })`. "The `body` wrapper is required from 2.0.0 onwards." The current package is `@forge/events` 3.0.12; its `PushEvent` type has a required `body` and optional `delayInSeconds` and `concurrency`, and its CHANGELOG lists 3.0.0 as "Adds support for TypeScript 5" and 2.0.0 as "Change `queue.push()` to accept events containing body and delay" (files `package/out/types.d.ts` and `package/CHANGELOG.md` in `https://registry.npmjs.org/@forge/events/-/events-3.0.12.tgz`). Inference: the schema page's example `queue.push({})` ([Manage database schemas](https://developer.atlassian.com/platform/forge/storage-reference/sql-api-schema/)) will not type-check under `strict`; push `{ body: {} }`.
- "The events processing can be delayed up to 15 minutes using the `delayInSeconds` setting. A maximum of 50 events can be pushed per request, up to a maximum combined payload of 200 KB."
- Consumer runtime: "You can specify up to 900 seconds (15 minutes)." Use cases include a function that "requires more than the Forge function maximum of 25 seconds".
- Delivery: "Async Events that are successfully enqueued are guaranteed to be delivered at least once within a defined retention window." and "It begins when the Async Event is successfully enqueued and lasts for 24 hours." (extendable to 96 hours) and "Retries use exponential backoff, with intervals reaching up to approximately 15 minutes between attempts."
- Limits ([Async events limits](https://developer.atlassian.com/platform/forge/limits-async-events/), 2026-02-26, `[pre-mid-2026]`), per installation: 50 events per request, 200 KB per request, "Maximum number of events pushed in one minute." is 500, and for functions with a timeout over 55 seconds "Maximum size of an individual event." is 100 KB. Inference: a fan-out of one event per epic is fine for a few hundred epics per site.

Function timeouts ([Invocation limits](https://developer.atlassian.com/platform/forge/limits-invocation/), 2026-12-09; [Function module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/function/), 2026-09-11)

- UI resolvers: 25 s. Web trigger, action and `rovo:agentConnector`: 55 s. "Runtime seconds (async events and scheduled trigger module)" is 900, with "Default timeout is 55 seconds. Use timeoutSeconds to extend it."
- `timeoutSeconds` "Valid range: 1 and 900 seconds", and a shared function gets the lowest timeout among its modules ("the function will timeout after 120 seconds, because that's the lowest value" in the page's own example).
- The tunnel hides timeouts: "Tunnelled app resolvers won't time out, unlike deployed apps." (Tunneling, above). Test the 25 s UI limit on a deployed build.

### Implications for Exit Clause

Declare one daily trigger with `timeoutSeconds: 900` (or fan out per epic through the queue), make every check idempotent per clause and date, await every promise, and never touch the trigger module in a late deploy because that resets all start times. Store the last-check time, show it in the panel, and run the same evaluation on panel open or a "Check now" action whenever it is stale.

## Q4. Jira UI modules and UI Kit

**Answer.** `jira:issuePanel` (button-opened, shown to users who can edit the issue) and `jira:issueContext` (collapsible sidebar panel with a status lozenge) both take `displayConditions`, so `issueType: Epic` limits either to epics (matched by type name). `jira:projectPage` works with UI Kit (`render: native`) but its subpages need Custom UI. A review screen can be a fullscreen UI Kit `Modal`, a project page, or the single `jira:globalPage`. UI Kit (`@forge/react` 10 or higher) has the table, lozenge, badge, progress bar, form, tabs and chart components the app needs.

### Evidence

Issue panel versus issue context

- "The `jira:issuePanel` module adds an issue panel to a Jira issue when a configured button is clicked. The content of the module is shown above the Activity panel on a Jira issue. Only users with permission to edit the Jira issue can see the configured button." and "It works in the new issue view but not the old issue view." and "Only Jira administrators can see the Show for all work items and Hide from all work items options in the issue panel menu." ([Jira issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/), 2026-10-09)
- "The `jira:issueContext` module adds a collapsible panel under the other fields on the right side of the issue view." and "Users can expand these panels to view app information or collapse them if they don’t need it." ([Jira issue context](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-context/), 2026-10-09). Its `status` property is "The badge, lozenge, or icon shown to the right of the `label`." and `dynamicProperties` can update it while the panel is collapsed. The page does not say who can see it.
- Do not use the glance module: "This module is being deprecated and replaced by Jira issue context module on Oct 6, 2023." ([Jira issue glance](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-glance/), 2026-05-06, `[pre-mid-2026]`)
- Both manifests take `resource`, `resolver`, `render: native` (UI Kit), `title`, `icon` and `displayConditions`.

Showing a module only on epics ([Display conditions](https://developer.atlassian.com/platform/forge/manifest-reference/display-conditions/), 2026-12-01; [Usage with Jira](https://developer.atlassian.com/platform/forge/manifest-reference/display-conditions/jira/), 2026-09-30)

- "In the example below, the Jira issue panel module will only be rendered on issues of a Bug type." with `displayConditions: issueType: Bug`. For epics use `issueType: Epic`; the same page uses `not: issueType: Epic` in another example.
- `issueType` is matched by name: "Checks if the name of the type of the currently displayed issue matches any of the provided values." A renamed epic type would fail it. The alternative is `jiraExpression`, which has an `issue` context variable.
- Not a security control: "Display conditions control whether a module appears in the user interface. They do not authorize access to data or operations."

Project pages and full-page screens

- "The `jira:projectPage` module adds the app in the horizontal tab navigation in Jira." URL: `/jira/{projectType}/projects/{projectKey}/apps/{appId}/{envId}`. Manifest example uses `render: native`. "This subpage feature works only with Custom UI applications." ([Jira project page](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-project-page/), 2026-09-22)
- "The `jira:globalPage` module adds an item in the `Apps` section of the main navigation." and "You can only register a single `jira:globalPage` module per app." ([Jira global page](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-global-page/), 2026-11-05)
- "Project pages are most suitable for the full-page apps in a single project." and the global page is "for larger apps that span multiple projects and entities." ([Jira full-page modules](https://developer.atlassian.com/platform/forge/jira-full-page-modules/), 2026-10-15). The ledger groups by team and project, so a global page may fit it better than a per-project tab.
- Modal: "A dialog that appears in a layer above the app’s UI and requires user interaction." ([UI Kit components](https://developer.atlassian.com/platform/forge/ui-kit/components/), 2026-12-10). Its `width` accepts `fullscreen` ([Modal](https://developer.atlassian.com/platform/forge/ui-kit/components/modal/), 2026-06-19, `[pre-mid-2026]`).

UI Kit versus Custom UI

- "UI Kit lets you build Forge app frontends with React and pre-built components that render natively" ([UI Kit](https://developer.atlassian.com/platform/forge/ui-kit/), 2026-11-19). It has limits: no DOM access, and apps are "restricted to using the components exported from @forge/react".
- "You must be on `@forge/react` major version 10 or higher to use the latest version of UI Kit components." ([UI Kit components](https://developer.atlassian.com/platform/forge/ui-kit/components/), 2026-12-10). The npm latest is 12.6.1.
- No current page names a single recommendation. The nearest is: "if you are looking for full customization, you can use Custom UI" ([Extend UI with custom options](https://developer.atlassian.com/platform/forge/extend-ui-with-custom-options/), 2026-05-21, `[pre-mid-2026]`).
- Known issue listed on the UI Kit page: "Using `TypeScript` for resolver files causes deployment failures." with error "TS2304: Cannot find the name “Forge UI“" and the workaround "adding a rule into the `tsconfig.json` file to only include the src file". The error text names the legacy Forge UI, so it may not apply, but the project's `tsconfig.json` includes `test` as well as `src`; check on the first deploy (Open question 13).

Components the screens need ([UI Kit components](https://developer.atlassian.com/platform/forge/ui-kit/components/), 2026-12-10)

- Table: "A table that displays rows of data with built-in pagination, sorting, and re-ordering functionality."
- Lozenge: "A visual indicator to display different status types or states." Badge: "A visual indicator for numeric values, such as tallies and scores." Tag, Section message and Empty state also exist.
- Progress: "A progress bar communicates the status of a system process." Its `value` is "between 0 and 1 inclusive" ([Progress bar](https://developer.atlassian.com/platform/forge/ui-kit/components/progress-bar/), 2024-01-29, `[old]`).
- Form: "A form component that allows for the inclusion of a list of components, a submit button, and a function that handles the submit event."
- Tabs: "Tabs are used to organize content by grouping similar information on the same page."
- Charts: "Bar chart", "Line chart", "Donut chart", "Pie chart", "Horizontal bar chart" and "Stack bar chart" are listed, which can draw the forecast distribution.

### Implications for Exit Clause

Use `jira:issuePanel` with `issueType: Epic` for sealing and amending, optionally add `jira:issueContext` for an always-visible status lozenge, and test with a read-only user (Open question 4). Put the ledger on `jira:globalPage` or accept a per-project `jira:projectPage` with a single UI Kit page and no subpages.

## Q5. Jira REST v3 for the evaluator

**Answer.** Use `POST /rest/api/3/search/jql` (token-paged, bounded JQL) in place of the removed `/search`, and `POST /rest/api/3/search/approximate-count` for a count (an estimate, bounded JQL only). Epic children are `parent = KEY`. Due-date changes come from the changelog (per issue, or `changelog/bulkfetch` for 1000 issues). Blocks links come from `fields=issuelinks`, and the link object carries no timestamp. Issues and links can be created through REST. Resolution dates cannot be backdated through REST (per 2022 staff answers and a 2026 support article), so a loader cannot create 12 weeks of Jira-resolved history.

### Evidence

Search and count (all from the [Jira v3 OpenAPI file](https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json), fetched 2026-12-14, unless noted)

- `GET /rest/api/3/search` is marked deprecated: "Endpoint is currently being removed." with a link to changelog entry CHANGE-2046. The changelog confirms the removal: "Removal of JQL search and Evaluate expression endpoints" ([CHANGE-2598](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-2598), 2025-06-30, `[old]`), covering `GET` and `POST /rest/api/2|3|latest/search`, `POST .../search/id` and `POST .../expression/eval`. Use the `search/jql` endpoints below.
- New search limits start inside the judging window: "Starting January 11, 2027, we’ll begin enforcing additional Jira Cloud search limits targeting the small number of JQL searches that retrieve or process excessive data." ([CHANGE-3657](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3657), 2026-12-11), and "Starting January 11, 2027, Jira will limit how far back JQL searches can query field-change history." (`WAS`, `WAS IN`, `CHANGED`, `UPDATEDBY()`; one-year default window) ([CHANGE-3652](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3652), 2026-12-10). Inference: none of these touches the planned calls (counts, `parent =` queries and the changelog endpoints); a user-written custom-count JQL that uses `CHANGED` or `WAS` would be limited to that window.
- `GET` and `POST /rest/api/3/search/jql`, scope `read:jira-work`: "Recent updates might not be immediately visible in the returned search results." with `reconcileIssues` as the remedy ("Accepts max 50 ids."). On `jql`: "For performance reasons, this parameter requires a bounded query. A bounded query is a query with a search restriction." with the unbounded example "`order by key desc`". Paging: "Note: The `nextPageToken` field is **not included** in the response for the last page, indicating there is no next page." and "It returns max 5000 issues." and "The greatest number of items returned per page is achieved when requesting `id` or `key` only." Default fields: "The default is `id`."
- Staleness ([Search and Reconcile](https://developer.atlassian.com/cloud/jira/platform/search-and-reconcile/), 2026-12-13): "The API doesn’t provide read-after-write consistency by default." and "The delay might vary from a few seconds to minutes, depending on the operation. The majority of modifications are shown within seconds." and "When utilizing the `reconcileIssues` pattern, consistency is ensured only for the specified issues."
- Count: `POST /rest/api/3/search/approximate-count`, scope `read:jira-work`, "Provide an estimated count of the issues that match the JQL. Recent updates might not be immediately visible in the returned output. This endpoint requires JQL to be bounded." Body `{"jql": "project = HSP"}`, response `{"count":153}`, where `count` is "Number of issues matching JQL query." Burst limit 150 per second paid and 37 free ([Rate limiting](https://developer.atlassian.com/cloud/jira/platform/rate-limiting/), 2026-12-13).
- `POST /rest/api/3/jql/parse` ("Parses and validates JQL queries.", scope `read:jira-work`) exists to check user-written JQL when the clause is drafted. Inference: whether it reveals an unbounded query is untested (Open question 6).

Epic children and fields ([JQL fields](https://support.atlassian.com/jira-software-cloud/docs/jql-fields/), Atlassian Support, undated)

- "Search for all child work items of a parent work item. For example, you can view all stories under the larger piece of work they belong to. This field works for both team-managed and company-managed spaces." with the example `parent = TEST-1234`.
- "As of February 2024, Epic link function has been retired in favor of Parent."
- Resolved date is searchable: "Search for work items that were resolved on, before, or after a particular date (or date range)." with alias `resolutionDate`. Due date: "Note that the due date relates to the date only (not to the time)." with alias `dueDate`.
- Creating children uses `parent` too: "New behavior: For issues in both company-managed and team-managed projects, provide the parent field (where applicable) for issues of all types." ([Epic Link deprecation](https://community.developer.atlassian.com/t/54048), staff, 2021-11, `[old]`), for "Public API endpoints that create or update issues" (create, bulk create and update), shown as `"parent": {"id": "10055"}` in the payload.

Changelog for `duedate`

- `GET /rest/api/3/issue/{issueIdOrKey}/changelog`, scope `read:jira-work`: "Returns a paginated list of all changelogs for an issue sorted by date, starting from the oldest."
- `POST /rest/api/3/changelog/bulkfetch`, scope `read:jira-work`: "You can request the changelogs of up to 1000 issues and can filter them by up to 10 field IDs." Request body `issueIdsOrKeys` (1 to 1000), `fieldIds` (up to 10), `maxResults` (default 1000, maximum 10000), `nextPageToken`.
- Each `Changelog` has `created`, `author` and `items`; each item (`ChangeDetails`) has `field`, `fieldId`, `fieldtype`, `from`, `fromString`, `to`, `toString`. The system due-date field key is `duedate` (it appears as `"duedate":"2019-05-11"` in the create-issue example and as `date1FieldKey` in a validator example). The changelog's own `fieldId` for the due date is not shown in the spec (Open question 9).
- Reparenting is recorded under another field name: "`IssueParentAssociation` will be the new source of truth in the issue history changelogs for information about issue reparenting" ([Deprecation notice](https://developer.atlassian.com/cloud/jira/platform/deprecation-notice-issue-reparenting-changelogs/), 2026-12-13).

Blocks links

- Read direction: "Provides details about the linked issue. If presenting this link in a user interface, use the `inward` field of the issue link type to label the link." (`IssueLink.inwardIssue`). Sample Forge payload: `"issueLinkType": {"id": "10000", "name": "Blocks", "inward": "is blocked by", "outward": "blocks"}` ([Jira events](https://developer.atlassian.com/platform/forge/events-reference/jira/), 2026-11-13). Inference: on issue X, an `issuelinks` entry of type Blocks whose `inwardIssue` is Y reads "X is blocked by Y". The spec's own example link-type list shows other labels (`{"id":"1010","inward":"Blocked by","name":"Blocks","outward":"Blocks"}`), so match on `type.name` or id, not on label text.
- Create: `POST /rest/api/3/issueLink`, scope `write:jira-work`: "Creates a link between two issues." and "This resource returns nothing on the creation of an issue link." The spec's permission text names only "the from (outward) issue", but the changelog is newer: "Starting 24 November 2025, Jira will require the "Link Issues" permission for all linking operations on both outwards and inwards issues." and "The following APIs will return a HTTP 401 error if the user lacks the “Link Issues” permission to one of the issues:" (create issue, bulk create, edit issue, transition issue, create issue link) ([CHANGE-2737](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-2737), 2025-08-13, `[old]`). Inference: for "A blocks B", A is `outwardIssue` and B is `inwardIssue` (untested, Open question 7); the app user needs Link Issues on both projects when the loader links issues, including links set in a create call.
- The `IssueLink` object has only `id`, `inwardIssue`, `outwardIssue`, `self` and `type` in the spec: no creation time. Read links with "`?fields=issuelinks`".
- Link age is therefore not in REST. Forge can tell you when a link appears: "created: `avi:jira:created:issuelink`" with payload fields `id`, `sourceIssueId`, `destinationIssueId`, `issueLinkType` and no timestamp field, "The required OAuth scope is `read:jira-work`." (Jira events, above). Whether the changelog records link creation is not documented in the spec (Open question 8).

Creating issues for the sample loader

- `POST /rest/api/3/issue`, scope `write:jira-work`: "Browse projects and Create issues project permissions for the project in which the issue or subtask is created." (the spec's wording, with the permission names in italics) and `POST /rest/api/3/issue/bulk`: "Creates upto **50** issues". Creating a project (`POST /rest/api/3/project`) needs the scope `manage:jira-configuration` and, in the spec's words, "Permissions required: Administer Jira global permission." The glossary's sample project is made by the loader, so this applies. Inference: the app user does not hold Administer Jira by default, so the project step probably needs `asUser()` from a site admin's click (Open question 16).
- Resolution date cannot be backdated. Staff, 2022-07-28 ([thread 60223](https://community.developer.atlassian.com/t/60223), `[old]`): "I believe the resolutiondate field cannot be updated via API." and "Yes, unfortunately, the resolution date cannot be updated programmatically and the workaround is by using CSV import as you’ve mentioned". The OpenAPI file never mentions `resolutiondate`; that proves little, because issue fields are a free-form map, so the staff answers and the support article below are the evidence. Both staff answers are from 2022 (Open question 15).
- Current Atlassian Support article ("Updated on September 24, 2026", [Change resolved date](https://support.atlassian.com/jira/kb/update-resolved-date-for-the-resolved-issues-in-jira-cloud/)): "This workaround applies to Jira Cloud and uses External System Import, which is available to Jira administrators only." and "If the format does not match, the import silently sets the Resolved date to the current date instead of the value in your file." The article says its content was generated by AI.
- Points and limits for these calls are in Q9.

### Implications for Exit Clause

ADR 0004 already handles the missing resolved history (a sample project reads a stored, labelled throughput history; real projects read it from Jira), and blocker age, now the age of the oldest open blocking issue, needs only `created` and no link timestamp. Creating the sample project needs Administer Jira, so that step probably cannot run under `asApp()` (Open question 16).

## Q6. `asApp()` versus `asUser()` and the scopes

**Answer.** Scheduled triggers run without a user, so `asApp()` (the app's own user) is the normal call there. `asUser()` is for UI Kit modules and prompts the user to grant access; `asUser(accountId)` needs offline-impersonation scopes and is a Preview feature. The evaluator needs `read:jira-work`; the sample loader adds `write:jira-work`; `storage:app` is needed only for KVS and entities.

### Evidence

- "Use this method to call an Atlassian API as the app, using the app user. If your app has all the required permissions, the request will work regardless of who uses the app." (`asApp`) ([requestJira](https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestjira/), 2024-11-08, `[old]`)
- "Use this method to call an Atlassian API as the user of the app." (`asUser`) with "Note: This context method is only available in modules that support the UI kit." and, if the user has not granted access, "If this error isn't caught, the user is prompted to grant access to the app." (same page)
- "Use this method to call an Atlassian API as any user." (`asUser(accountId)`) "requires specifying offline user impersonation support for the scopes being used." (same page). Manifest: "If your app needs to use offline user impersonation (e.g. to impersonate a user from a scheduled trigger), you will need to specify the scopes as a map instead, and specify `allowImpersonation: true`" ([Permissions](https://developer.atlassian.com/platform/forge/manifest-reference/permissions/), 2026-09-16). Status: "[Preview] Support for Forge offline user impersonation" ([CHANGE-2522](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-2522), 2025-06-18, `[old]`); I found no later entry that calls it generally available. Inference: do not build on it; the evaluator needs only `asApp()`.
- "You must use the `route` tagged template function to construct the path" (requestJira page). Scopes are declared with "Your app should use the minimum set of scopes required." (Permissions page).
- Scopes per operation, from the OpenAPI file, classic scope state "Current" (granular scopes are "Beta"): `read:jira-work` for `search/jql`, `search/approximate-count`, issue changelog, `changelog/bulkfetch`, `GET issue`, `issueLinkType` and `jql/parse`; `write:jira-work` for create issue, bulk create, `issueLink` and issue property `PUT`; `manage:jira-configuration` for create project.
- Permissions are the app user's: "Issues are included in the response where the user has: Browse projects project permission for the project containing the issue." (search endpoints, OpenAPI file). Inference: under `asApp()` that user is the app user, so a custom-count JQL sees only issues in projects where the app user has Browse projects; whether a new site grants it by default is untested (Open question 14).
- Right after install the app user may lack rights: "the `installed` event may be sent before the app is granted the permissions needed to call certain APIs using `.asApp()`." and "For large sites, it may take a very long time (minutes) for your app user to be fully granted the requisite permissions." ([Life cycle events](https://developer.atlassian.com/platform/forge/events-reference/life-cycle/), 2026-04-07, `[pre-mid-2026]`). The page advises retrying 401 and 403 responses. A later changelog entry says the sync is being removed: "We are updating how Forge permission checks are implemented in Jira for asApp requests. This internal change simplifies the evaluation process and removes the requirement for permissions to be synced to Jira at installation time." and "The update is being rolled out progressively on a tenant-by-tenant basis." ([CHANGE-3445](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3445), 2026-09-17). Inference: keep a short retry after install, since a given site may not have the change yet.
- Rate limits apply to Forge: "The new rate limits will apply to all Forge, Connect, and OAuth 2.0 (3LO) apps." ([Rate limiting](https://developer.atlassian.com/cloud/jira/platform/rate-limiting/), 2026-12-13)

### Implications for Exit Clause

Run the daily evaluator with `asApp()` and the minimum scopes (`read:jira-work`, plus `write:jira-work` if the loader ships, and `manage:jira-configuration` only if the loader creates its own project, which is a broad scope to ask a judge for). Have the loader retry 401 and 403 for a few minutes after install, or run it on a button click rather than on the install event.

## Q7. Forge CLI, Node versions and runtimes

**Answer.** The documented install is global (`npm install -g @forge/cli`), needing Node 22.23.4 or later on 22, or 24.22.1 or later on 24 (the package `engines` also allows 26.12.1 and later). Function runtimes are `nodejs22.x`, `nodejs24.x` and `nodejs26.x`. A local devDependency or `npx` is not documented, but works on this machine: `npx --no-install forge --version` prints `16.1.0` under Node 24.24.0 and refuses to run under Node 25.2.1.

### Evidence

- "Install the Forge CLI using npm." and "You'll install the CLI globally so that the commands can be run across your system." and `npm install -g @forge/cli` ([Getting started](https://developer.atlassian.com/platform/forge/getting-started/), 2026-11-26).
- "The Forge CLI requires a fully supported LTS release of Node.js installed; namely, versions 22.x (22.23.4 or later) or 24.x (24.22.1 or later)." (same page). Also "Do not use `sudo` or root user when running `forge`."
- npm registry: `@forge/cli` latest 16.1.0, published 2026-12-07, `engines` `{"node": "^22.23.4 || ^24.22.1 || >=26.12.1"}`, `bin` `{"forge": "out/bin/cli.js"}`. README: "Install the CLI globally by running:" `npm install -g @forge/cli` (`https://registry.npmjs.org/@forge/cli`).
- "To upgrade the Forge CLI, completely remove the Forge CLI and install it again." and "Each CLI version will only be supported 6 months after release." ([Forge CLI](https://developer.atlassian.com/platform/forge/cli-reference/), 2026-11-20)
- Login: an API scoped token; for automation "you can provide your login email and token through the environment variables `FORGE_EMAIL` and `FORGE_API_TOKEN`" (Getting started). `forge login` also asks "Allow Forge to collect CLI usage and error reporting information?" (same page), which can be declined.
- Runtimes: "Forge functions support Node.js 22, 24, and 26." and "Node.js 20 reached end-of-life on April 30, 2026. We recommend upgrading to `nodejs26.x`." ([Node.js runtime](https://developer.atlassian.com/platform/forge/function-reference/nodejs-runtime/), 2026-12-11). Manifest: "`nodejs26.x` (recommended)", `nodejs24.x`, `nodejs22.x` ([Manifest](https://developer.atlassian.com/platform/forge/manifest-reference/), 2026-12-09). Changelog: "Forge functions can now run on Node.js 26 in the native Node.js runtime. To opt in, use Forge CLI 16.1.0 or later, set app.runtime.name to nodejs26.x in your manifest, and deploy your app." ([CHANGE-3665](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3665), 2026-12-07), and "The Forge CLI now requires Node.js 22.23.4, 24.22.1, 26.12.1 or newer" ([CHANGE-3537](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3537), 2026-10-26). Inference: the local Node 24.24.0 matches `nodejs24.x`; `nodejs26.x` was announced a week ago.
- `npx` and local installs, staff statements in old threads: "You could install the Forge CLI in a global namespace rather than as a dependency of your module (or in a separate directory and specify the path when calling it)." and "the installation guide recommends installing it globally so as not to share node_modules with other projects." ([thread 65238](https://community.developer.atlassian.com/t/65238), 2023, `[old]`), where a local install in a package with `"type": "module"` failed with `ERR_REQUIRE_ESM`. A staff-written alternative installs the CLI in a separate `~/npm-global` project and puts its `node_modules/.bin` on the PATH ([thread 75628](https://community.developer.atlassian.com/t/75628), 2023, `[old]`).
- Local check on this machine (read-only): `which -a forge` finds only Foundry's `forge`; the project's `node_modules/@forge/cli` is 16.1.0 with the same `engines`. Under Node 25.2.1 the CLI prints "Unsupported Node.js version. The CLI requires Node.js ^22.23.4 || ^24.22.1 || >=26.12.1, but you're using Node.js v25.2.1." Under `mise` Node 24.24.0, `npx --no-install forge --version` prints `16.1.0`. The project's `package.json` has no `"type": "module"`, so the 2023 ESM failure does not apply.

### Implications for Exit Clause

Keep running the CLI through `npx forge` from the repo root under the pinned Node 24.24.0, and keep `"type": "module"` out of `package.json`. Treat the local-install route as working but unsupported by the docs; a global install under the same Node version is the documented fallback.

## Q8. Distribution, judges' environment and a second site

**Answer.** Judges need the production environment, shared with the status "Sharing", and an installation link; the person installing must be a site admin. The link needs a production deployment, so a development build cannot be given to judges. A contributor can install a development build with the CLI; whether that works on a site other than their own demo site is not stated (Open question 12). The Devpost rules require the link.

### Evidence

- "Using the Forge CLI, deploy your app to the production environment." then Developer console, Distribution, Edit, choose the sharing status, "Select which Atlassian apps you want your user to install your app onto." and "Copy the installation link". ([Distribute your apps](https://developer.atlassian.com/platform/forge/distribute-your-apps/), 2026-10-30)
- "Apps with distribution status set to **Not sharing** can only be installed by contributors of the app (developers listed in the developer console)." and "Use **Sharing within organization** only when every installing admin belongs to an organization of the app owner." and "Installing users must be an admin of the site they're installing the app on." (same page). Use "Sharing" for judges outside your organization. The changelog entry that introduced the organization level says: "Restricted installation: Only members of the app owner's organization can install the app using the installation link." ([CHANGE-3533](https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3533), 2026-10-28).
- Choose Jira only: "if you select both Jira and Confluence, your user can only install it on sites running both Jira and Confluence." (same page)
- Staff, 2024-03 ([thread 78533](https://community.developer.atlassian.com/t/78533), `[old]`): "Please deploy the app to production using forge deploy -e production to enable the installation link."
- CLI: `forge deploy -e production`, then `forge install -e production` ([Promote an app](https://developer.atlassian.com/platform/forge/staging-and-production-apps/), 2026-12-02). "Once your app is deployed to production, you can distribute it to users through the developer console."
- Development builds on another site: "If you want to use your Forge app on your own Atlassian site, you can install it directly using the Forge CLI without enabling sharing." (Distribute your apps). `forge install` takes `-e`, `-s/--site`, `-p/--product` and `-d/--demo-site` ([install command](https://developer.atlassian.com/platform/forge/cli-reference/install/), 2026-12-07). Whether a development-environment install on a site other than your demo site is blocked is not stated (Open question 12).
- A second site: "Only one active demo site is assigned to each developer." and "Demo sites are active for 90 days by default." ([Provision a demo development site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/), 2026-08-14). The same page points to "a traditional Atlassian cloud developer site" for another site and says "Deactivating a demo site doesn't uninstall an app from other Atlassian sites."
- Development and staging builds are marked and temporary: the title gets the suffix `(DEVELOPMENT)`, and "Starting February 1, 2027, Forge enforces a time to live (TTL) for all non-production environments." with development at 90 days, staging at 180 and production unlimited ([Deployment time to live](https://developer.atlassian.com/platform/forge/deployment-time-to-live/), 2026-12-02). The rules give "Judging Period: Tuesday, January 5, 2027 (1:00 pm Pacific Time) – Wednesday, February 3, 2027 (5:00 pm Pacific Time)" ([Codegeist 2026 rules](https://codegeist2026.devpost.com/rules)). The clock runs from the last deployment ("The TTL is measured from the date of your last deployment to a specific environment. Every new deployment resets the clock."), so inference: a development build last deployed on 2026-12-22 would be deleted about 2027-03-22, after judging; a build last deployed before about 2026-11-03 would be deleted on 2027-02-01, inside the window. Production is not affected.
- Contest rules ([Codegeist 2026 rules](https://codegeist2026.devpost.com/rules)): "Provide access to an installation link for the judges and review team to test your application." and "The Project must be capable of being successfully installed in a judge’s test environment via an installation link".
- Licensed or listed apps cannot be link-shared: "Apps that already have a license in the app manifest or have been submitted for listing on Marketplace can't be shared via installation link". Do not add a `licensing` block.
- Upgrades after judges install: adding `sql` later forces a major version and admin consent (Q1), and Atlassian runs short write-operation maintenance windows: "Atlassian will be undergoing scheduled maintenance with up to 1 minute of downtime in the commercial perimeter on 2026-08-05 between 04:00 and 07:00 UTC." with install, uninstall, upgrade and deploy among the blocked operations: "Expect to see the above operations fail with 500 status code" ([App Write Operations Downtime](https://developer.status.atlassian.com/incidents/hp836jtrmrgv), 2026-08-05).

### Implications for Exit Clause

Deploy to production early, create the link with status "Sharing" and Jira only, and test it from a second site that has a different admin account or a separate developer site. Ship the `sql` module and the final scopes in that first production deploy so no judge ever needs a consent upgrade.

## Q9. Limits that might bite

**Answer.** Function time is 25 s for UI resolvers, 55 s for web triggers and actions, and 900 s for scheduled triggers and async consumers. Memory is 512 MB by default and can be set from 128 to 1024 MB. The app needs no egress. Jira REST is limited by a shared 65,000-point hourly pool, per-second burst limits and per-issue write limits.

### Evidence

Invocation limits ([Invocation limits](https://developer.atlassian.com/platform/forge/limits-invocation/), 2026-12-09)

- "Runtime seconds (async events and scheduled trigger module)" 900; web trigger, action and `rovo:agentConnector` 55; UI 25. "Memory" is "1,024MB available memory per invocation. Default memory limit is 512MB." "Ephemeral disk space" 512MB. Payload 5MB; front-end request 500KB; front-end response 5MB.
- Per user "1,200 per minute"; per install "7,000 per minute and 300 per second (whichever is hit first)".
- Logging: "Log lines per invocation" is "100 per runtime minute (rounded up)" and "A function without a timeout declared is limited to 100 log lines."
- Manifest: memory "The value can be between 128 MB and 1,024 MB." and architecture `arm64` or `x86_64` ([Manifest](https://developer.atlassian.com/platform/forge/manifest-reference/), 2026-12-09). The Node.js runtime page says "Your app will be provided with 512MB of memory per invocation."

Egress

- "By default, if your Forge app is relying on a FaaS function that calls a third-party website" the call fails, and domains must be declared in `permissions.external.fetch` ([Runtime egress permissions](https://developer.atlassian.com/platform/forge/runtime-egress-permissions/), 2026-10-07).
- Requests to Atlassian APIs are not counted as egress: "Egress requests" is "100 per runtime minute (rounded up)" "excluding those made using requestJira or requestConfluence" (Invocation limits, above).
- Runs on Atlassian: "Your app must not egress data, with the exception of egress for analytics purposes." ([Runs on Atlassian](https://developer.atlassian.com/platform/forge/runs-on-atlassian/), 2026-08-24). `forge eligibility` checks this ([command](https://developer.atlassian.com/platform/forge/cli-reference/eligibility/), 2026-12-07). Declaring no external fetch domain also keeps data residency simple: Forge assumes remote storage if "An external domain defined in fetch" exists ([Data residency](https://developer.atlassian.com/platform/forge/data-residency/), 2026-09-28).

Jira REST rate limits ([Rate limiting](https://developer.atlassian.com/cloud/jira/platform/rate-limiting/), 2026-12-13)

- "Enforcement of the new points-based API rate limits and tiered quota rate limits for Jira and Confluence Cloud apps will begin on March 2, 2026". The changelog says it started in phases: "The rollout will begin with a small percentage of apps and gradually expand over several weeks" and "The vast majority of apps are already operating well within these limits and will not be affected." ([CHANGE-3080](https://developer.atlassian.com/cloud/jira/platform/changelog/#CHANGE-3080), 2026-03-02). To see whether enforcement has reached an app: "Quota-related headers with a Beta- prefix (e.g., Beta-RateLimit-Policy: "global-app-quota") indicate enforcement has not yet begun for your app."
- "Each request starts with a base cost of 1 point, and additional points are added for each object involved. Write requests are charged only the base cost, with no additional points." and, under the heading "Tier 1" (global pool, the default), "Your app shares a single 65,000 point hourly quota across all tenants." Quotas "reset at the top of each UTC hour".
- Burst, requests per second, paid and free sites: GET 100 and 25, POST 100 and 25, PUT 50 and 12, DELETE 50 and 12; `approximate-count` 150 and 37, issue changelog `GET` 200 and 50, `GET` issue 150 and 37 (the page's endpoint table). "Short window: 20 write operations per 2 seconds" and "Long window: 100 write operations per 30 seconds" per issue. A limit hit returns `429 Too Many Requests` with a `Retry-After` header.
- Cost table: core domain objects such as issues, read by `GET`, are 1 point each ("Standard read operations on primary content"); writes are 1 point. Inference: reading 100 children of one epic costs about 100 points, so a daily check of a few dozen epics is a few thousand points a day against a pool of 65,000 per hour shared by every site that installs the app; this is negligible for judging but is the figure to watch if the app is ever listed. The sample loader should space writes to one issue and respect `Retry-After`.

Other

- Billing and free allowances are in Q1. SQL development databases cap at 128 MiB.
- Storage API limits, SQL limits and async limits are in Q1 and Q3.

### Implications for Exit Clause

No limit blocks the design. A check run when the panel opens must finish well inside the 25 s UI timeout (a handful of Jira calls and an in-memory 2,000-trial simulation do), the loader may not fit in one resolver call and is better run from an async consumer, and the 900 s trigger cap (fan out per epic), the 100 log lines per minute and Jira's eventually consistent search right after the loader writes all need a plan.

## Where the PRD, the ADRs and the platform disagree

Files read on 2026-12-14 at about 02:20 local time: `docs/prd.md`, `GLOSSARY.md` and `docs/adr/0001` to `0008`. The glossary and ADRs 0004 and 0008 changed at about 02:15, while this note was being finished, and items 6 to 10 were open until then. Re-read the files if they change again. Quotes from project files are exact.

Still open:

1. Second-site test. The PRD says "Create the install link through Forge sharing and test it on a second site." Only one demo site is assigned to each developer (Q8), so the second site must be one the tester administers (for example another cloud site); the install link also needs a production deploy first.
2. Ledger placement. The PRD wants "A project page with the follow through ledger" and "Counts only, by team and project". The glossary says the ledger "never names individuals" and that the team is "the epic's Team field when set, otherwise its project's name". A `jira:projectPage` tab shows one project, so a ledger across projects fits the single `jira:globalPage` better (Q4). Decide which the demo needs.
3. The sample loader. The glossary says a sample project is "A Jira project made by the sample data loader." Creating a project needs the Administer Jira global permission (Q5), which the app user may not hold under `asApp()`, and one UI resolver call is limited to 25 s (Q9). Inference: the project step needs `asUser()` from an admin's click, with the issues and links created from an async consumer. Test: Open question 16.
4. Schema readiness against the ten-minute goal. The PRD's success test is that a judge can do everything "all within ten minutes of installing", and ADR 0008 falls back to key-value storage "if the schema is not ready within minutes of a fresh install". The docs give no time for the schema to be ready, and the schema page ([Manage database schemas](https://developer.atlassian.com/platform/forge/storage-reference/sql-api-schema/)) warns "your app should only have one `migrationRunner` invocation" while `src/store/db.ts`, as read at 02:20, runs `migrationRunner...run()` lazily from the first query of each warm function instance. Settle both with the test in Open question 3.
5. ADR 0008's reason against key-value storage. It says "its read-modify-write of a whole clause can lose an answer to a racing check". That holds for plain KVS, whose transactions are unconditional (Q1); custom entities add conditional transactions that can guard a write. The decisive reason is aggregation: neither KVS nor entities can count or group (Q1).

Settled since the first draft of this note, and consistent with the platform:

6. Seeding history. The PRD risk table says "The sample data loader seeds 12 weeks of history". ADR 0004 now agrees with the platform: "Jira cannot backdate resolution dates through REST", so "A sample project's forecast therefore reads a stored 12-week throughput history seeded by the loader and labelled as sample data". Q5 confirms the premise, with the caveat in Open question 15 that the staff answers date from 2022.
7. Blocker age. The PRD says "The oldest open issue linked as ... in days." and the glossary says "How old, in days, the oldest open issue is that blocks the epic or one of its open children". Both mean the age of the blocking issue, which REST gives from `created`; link creation time, which REST does not give (Q5), is not needed. Caveat: an old issue that is newly linked as a blocker reads as old at once.
8. Storage. The PRD asks "Forge SQL or key value storage for clause snapshots?" ADR 0008 answers Forge SQL with insert-only tables, which is the recommendation below.
9. Daily checks. The PRD already lists the risk and the fallback: "Also evaluate when the epic panel opens, and show the last check time". The platform supports it: the docs promise no time for a first daily run on a fresh install, and 2026 had four platform incidents touching scheduled work plus one reported 36-hour stall (Q3). The glossary's Check ("run daily, on demand, or when the epic panel opens") and ADR 0004's check on every sample-clock advance keep the judge path off the trigger.
10. "Install in Jira only." matches the sharing screen, where choosing Jira alone avoids the requirement that a site run both products (Q8).

## Recommendation: storage

Use Forge SQL as the system of record, designed as insert-only event tables so that no multi-statement transaction is needed.

Shape (Inference, using only documented SQL behaviour):

| Table | One row per | Notes |
|---|---|---|
| `clause_event` | seal, amendment or stop | `clause_id`, `seq`, `kind`, `epic_key`, `project_key`, `team`, `actor`, `reason`, `conditions` (`TEXT` JSON), `baseline` (`TEXT` JSON, seal only), `at`; `UNIQUE(clause_id, seq)` rejects a duplicate version without a transaction |
| `check_result` | clause and check date | readings and last-check time; `UNIQUE(clause_id, check_date)` makes the daily trigger idempotent |
| `firing` | crossing | `UNIQUE(clause_id, condition_key, crossing)`; evidence as `TEXT` |
| `answer` | firing | `UNIQUE(firing_id)` enforces ADR 0001's "Each Firing gets exactly one Answer" |

- Ledger: one query over `clause_event` joined to the latest `seq` per clause, `GROUP BY team, project_key`.
- IDs: app-generated, never `AUTO_INCREMENT` (the page's concern is hotspots on very large datasets, which this app will not reach, but a random id or a composite key such as `(clause_id, seq)` costs nothing). A UUID as `VARCHAR(36)` is readable in the console; `BINARY(16)` is what the page recommends and is hidden in the console viewer.
- Types: store JSON as `TEXT`, parse in code; store timestamps as ISO-8601 UTC text; dates and `BIGINT` come back as strings.
- Migrations: queue DDL with `migrationRunner.enqueue` under stable operation names, run it from an async consumer (`timeoutSeconds: 900`) fed by `avi:forge:installed:app` and `avi:forge:upgraded:app`, make every statement idempotent, and have every resolver check that the schema is ready (and say so in the UI) before its first query; when it is not, the resolver pushes the migration event instead of running migrations itself, so the consumer stays the only caller of `migrationRunner`. Later schema changes shipped in minor versions get no upgrade event, so they need the same check-and-run path from a resolver, or from the daily trigger (Q1, Manage database schemas: the page offers "a scheduled trigger that runs periodically to retry any pending or failed migrations" as a way to push the event).
- Declare the `sql` module in the first production deploy; adding it later is a major version upgrade that needs admin consent.

Why: the ledger needs aggregation, which only SQL provides; an append-only log maps onto insert-only tables; SQL, KVS and entities are all per-installation and data-residency-enabled; the limits (1 GiB production, 150 DML per second) far exceed the demo; and cost is negligible against the free allowance (1 hr compute, 100,000 requests, about 1 GB-month of storage).

Risks to carry:

- Schema readiness on a fresh install, because the install event, the app user's permissions and the migration all finish at different times (Open question 3), and a SQL maintenance window can make an install fail (CHANGE-2431).
- Transactions are unavailable or undocumented, so every write must be one statement with a uniqueness constraint behind it.
- Development databases cap at 128 MiB and the console shows table contents only outside production, with `TEXT` and `JSON` hidden.
- SQL's free compute allowance is 1 hr per month; the evaluation is light, but watch it in the usage view.
- The page set is mixed in age: the schema and query-policy pages are dated before mid-2026.

Fallback: if the day-one test shows the schema is not ready within a few minutes of a fresh install on a second site, or SQL cannot be added cleanly, use KVS plus custom entities: an entity `clauseEvent` with an index for the clause and one for team and project, writes through conditional transactions, and the ledger computed in code. Settle the entity indexes early, because every index change blocks installs for at least 5 minutes after a deploy and a deployed production index can never be deleted. Do not use entity properties for any of this.

## Open questions the docs do not settle

Each has the smallest test that would settle it. Tests that need a sign-in, a deploy or an install are for the app owner; nothing here was run against a live Forge app.

1. Does Forge SQL support any transaction or batch today? The Storage overview lists "transactions" for SQL; no reference page documents one; the 4.0.12 types have no such method; the query policy page does not mention `BEGIN`, `COMMIT` or `ROLLBACK`. Test: after the first deploy, call `sql.executeRaw('START TRANSACTION')` and read the result or the `SQL_POLICY_VIOLATION` error.
2. Do scheduled triggers fire in the development environment on a fresh install, and how soon does a `day` trigger first run? Test: deploy a `fiveMinute` trigger that writes a timestamp to KVS and look after 15 minutes; then install a `day` trigger on a second site and record the first-run time.
3. How long after a link install on a second site until the SQL schema is ready? Test: install the production build, poll `migrationRunner.list()` every 10 seconds from a resolver that does not run migrations itself, and record the time the last migration appears. Also try calling `migrationRunner.run()` once more from a resolver after a failed first run, given "your app should only have one `migrationRunner` invocation". The current `src/store/db.ts` runs `migrationRunner.enqueue(...).run()` from the first query of every warm instance, so also fire two resolver calls at the same moment on a freshly installed site and check that both succeed and that `list()` shows each migration once.
4. Does `issueType: Epic` still match after the epic type is renamed, and does a read-only user see `jira:issuePanel` or `jira:issueContext`? Test: install on a second site, rename the type, and open an epic as a browse-only user.
5. Can the issue panel be pinned for all work items so judges do not need to click its button? The OpenAPI file lists `POST /rest/api/3/forge/panel/action/bulk/async` ("Bulk pin or unpin issue panel to projects"). Test: call it for the sample project and reload an epic.
6. Does `POST /rest/api/3/jql/parse` reveal an unbounded query so the clause form can reject it? Test: parse `order by key desc` and `project = X` and compare the returned structures.
7. Which side is `inwardIssue` when a Blocks link is created? Test: create one link with `POST /rest/api/3/issueLink` and read `fields.issuelinks` on both issues.
8. Does the changelog record link creation, so that link age can be read? Test: add a Blocks link, then read `GET /rest/api/3/issue/{key}/changelog` on both issues and look for an item for the link with its `created` time. The only hint I found is a 2016 tracker ticket, not a primary source.
9. Does `POST /rest/api/3/changelog/bulkfetch` accept `fieldIds: ["duedate"]` and return `fieldId` `duedate` items? Test: change a due date twice, then call it.
10. How stale is `search/jql`, and how accurate is `approximate-count`, right after the loader creates issues? Test: create three children, call both at once, and repeat every 5 seconds until they agree.
11. Does the first production deploy or the sharing screen demand billing details? The pricing page says "Once pricing takes effect, you’ll need to provide billing details to continue using Forge."; the developer-space billing page says "No payment is required." within the free threshold. Test: open the developer console billing page for the space before the first production deploy.
12. Is a development-environment install on a site other than your demo site allowed through the CLI? Test: `npx forge install -e development -s <other-site> -p Jira`, then uninstall.
13. Does `forge deploy` accept this project's `tsconfig.json`, whose `include` has `test` as well as `src`? The UI Kit page lists a TypeScript deployment failure with a workaround that narrows `include` to `src`. Test: the first deploy.
14. Does the app user on a fresh site have Browse projects on the sample project and on other projects? Test: after install, run the evaluator's `search/approximate-count` with `asApp()` against a project the app has not been given a role in, and compare the count with the number the admin sees.
15. Is the resolution date still not settable through the API in 2026? The staff answers are from 2022, and the 2026 support article describes only the CSV route. Test: `GET /rest/api/3/issue/{key}/editmeta` for a resolved issue and look for `resolutiondate`, then try a `PUT` with `fields.resolutiondate` on a scratch issue.
16. Can the loader create the sample project? The spec says the create-project call needs "Permissions required: Administer Jira global permission.", and no page says whether the app user holds it. Test: from a resolver, call `POST /rest/api/3/project` once with `asApp()` and once with `asUser()` as a site admin, and record both status codes. If `asApp()` is refused, the project step needs the admin's click, or the admin names an existing project for the loader to fill.
