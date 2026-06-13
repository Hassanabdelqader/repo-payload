> Source: https://payloadcms.com/docs/database/overview, /mongodb, /postgres, /sqlite, /migrations, /transactions, /indexes (Payload CMS v3 docs, fetched 2026-06-13)

# Payload CMS v3 — Database

## 1. The Database Adapter Concept

Payload is database-agnostic. It talks to your database through a **database adapter** — a thin layer that translates Payload's internal data structures into the database's native structures. You choose an adapter and pass it to the `db` property of your Payload Config.

Adapters are **external dependencies**: they are published as separate packages and must be installed alongside `payload`.

### Official adapters

| Database | Package | ORM/driver | Factory function |
|----------|---------|-----------|------------------|
| MongoDB | `@payloadcms/db-mongodb` | Mongoose | `mongooseAdapter` |
| Postgres | `@payloadcms/db-postgres` | Drizzle ORM + `node-postgres` (`pg`) | `postgresAdapter` |
| Postgres (Vercel) | `@payloadcms/db-vercel-postgres` | Drizzle ORM + `@vercel/postgres` | `vercelPostgresAdapter` |
| SQLite / Turso / libSQL | `@payloadcms/db-sqlite` | Drizzle ORM + `@libsql/client` | `sqliteAdapter` |
| Cloudflare D1 (SQLite) | `@payloadcms/db-d1-sqlite` | Drizzle ORM | `sqliteD1Adapter` |

Minimal wiring:

```typescript
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'

export default buildConfig({
  // ...
  db: mongooseAdapter({
    url: process.env.DATABASE_URL,
  }),
})
```

### Document vs. relational — and how to pick

**MongoDB (non-relational / document):**
- A document is stored as a single record regardless of localization, blocks, or arrays — no extra tables/joins.
- Flexible/dynamic schemas; minimal schema-enforcement overhead.
- Schema changes do **not** require migrations (migrations are only needed to transform existing documents between schema versions).

**Postgres / SQLite (relational, Drizzle-based):**
- Strong data consistency enforced at the database level.
- Localized fields, arrays, blocks, relationships, and versions are split into **separate related tables** (suffixed `_locales`, `_rels`, `_v`, etc.).
- Best for "flat", stable schemas.
- **Schema changes require migrations** outside of development.

**Rule of thumb:** pick MongoDB for highly dynamic/nested content and zero-migration iteration; pick Postgres/SQLite when you want relational integrity, SQL access, and explicit migrations. Postgres for production-grade relational workloads; SQLite/Turso for lightweight/edge deployments.

**Known limitation:** the Point Field is not yet supported in SQLite.

---

## 2. MongoDB — `@payloadcms/db-mongodb`

```typescript
import { mongooseAdapter } from '@payloadcms/db-mongodb'

export default buildConfig({
  collections: [ /* ... */ ],
  db: mongooseAdapter({
    url: process.env.DATABASE_URL,
  }),
})
```

### Config options

| Option | Purpose |
|--------|---------|
| `url` *(required)* | MongoDB connection string. |
| `connectOptions` | Override default MongoDB/Mongoose connection settings. |
| `collectionsSchemaOptions` | Customize Mongoose schema options per collection. |
| `autoPluralization` | Auto-pluralize singular collection slugs into Mongoose collection names. |
| `bulkOperationsSingleTransaction` | Process bulk update/delete one-at-a-time instead of batched. |
| `disableIndexHints` | Disable ID index hints (improves AWS DocumentDB compatibility). |
| `migrationDir` | Custom directory for migrations. |
| `transactionOptions` | Configure transaction behavior, or `false` to disable transactions. |
| `collation` | Enable language-specific string comparison (MongoDB 3.4+). Affects sort by locale — test before production. |
| `allowAdditionalKeys` | Preserve MongoDB data not present in the Payload schema. Note: access control does **not** apply to such preserved data. |
| `allowIDOnCreate` | Allow a provided `id` in create operations. |
| `disableFallbackSort` | Disable automatic fallback sorting on non-unique fields. |
| `useAlternativeDropDatabase` | Use `collection.deleteMany({})` instead of the raw drop command. |
| `useBigIntForNumberIDs` | Use BigInt for number-type custom IDs. |
| `useJoinAggregations` | Use correlated subqueries for joins (default `true`). |
| `usePipelineInSortLookup` | Use a pipeline in `$lookup` aggregation (default `true`). |

### Accessing Mongoose models
- Collections: `payload.db.collections[slug]`
- Globals: `payload.db.globals`
- Versions: `payload.db.versions[entitySlug]`

### Compatibility presets

```typescript
import { mongooseAdapter, compatibilityOptions } from '@payloadcms/db-mongodb'
```

`compatibilityOptions` provides presets for DocumentDB, Azure Cosmos DB, and Firestore.

### Gotchas
- **Transactions require a replica set** connection.
- **Azure Cosmos DB:** no cross-collection transactions; requires `indexSortableFields: true`.
- **`allowAdditionalKeys`:** access control will not protect data outside the Payload schema.

---

## 3. Postgres — `@payloadcms/db-postgres` (Drizzle)

```typescript
import { postgresAdapter } from '@payloadcms/db-postgres'

export default buildConfig({
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),
})
```

### Config options

| Option | Purpose |
|--------|---------|
| `pool` *(required)* | Connection parameters passed to Drizzle / `node-postgres`. |
| `push` | Enable/disable Drizzle `db push` in development (**enabled by default**). |
| `migrationDir` | Custom migrations directory. |
| `schemaName` | Postgres schema name (default `'public'`). |
| `idType` | `'serial'` or `'uuid'` for ID columns. |
| `transactionOptions` | `PgTransactionConfig`, or `false` to disable transactions. |
| `disableCreateDatabase` | Prevent auto database creation. |
| `localesSuffix` | Localized-fields table suffix (default `'_locales'`). |
| `relationshipsSuffix` | Relationships table suffix (default `'_rels'`). |
| `versionsSuffix` | Versions table suffix (default `'_v'`). |
| `blocksAsJSON` | Store blocks as a JSON column instead of a relational structure (faster, fewer tables, loses relational querying of block fields). |
| `beforeSchemaInit` | Drizzle hook run **before** schema building. |
| `afterSchemaInit` | Drizzle hook run **after** schema building (extend tables with unsupported features). |
| `generateSchemaOutputFile` | Custom output path for the generated schema. |
| `allowIDOnCreate` | Allow passing an ID on create. |
| `readReplicas` | Array of read-replica connection strings. |
| `readReplicasAfterWriteInterval` | Delay (ms) before routing reads to replicas (default `2000`). |
| `prodMigrations` | Run-at-runtime migrations array (see Migrations section). |

### Vercel Postgres variant

```typescript
import { vercelPostgresAdapter } from '@payloadcms/db-vercel-postgres'

export default buildConfig({
  db: vercelPostgresAdapter(), // reads POSTGRES_URL from env by default
})
```

**Gotcha:** this adapter auto-detects localhost connections and switches from `@vercel/postgres` to the `pg` module. Pass `forceUseVercelPostgres: true` to override.

### Drizzle access

Generate the schema:

```bash
npx payload generate:db-schema
```

Query Drizzle directly:

```typescript
import { posts } from './payload-generated-schema'
import { eq, sql, and } from '@payloadcms/db-postgres/drizzle'

const results = await payload.db.drizzle.query.posts.findMany()
```

Exposed on `payload.db`: `tables`, `enums`, `relations`, `drizzle`.

---

## 4. SQLite — `@payloadcms/db-sqlite` (Drizzle + libSQL)

```typescript
import { sqliteAdapter } from '@payloadcms/db-sqlite'

export default buildConfig({
  collections: [ /* ... */ ],
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL,
      authToken: process.env.DATABASE_AUTH_TOKEN, // for Turso
    },
  }),
})
```

### Config options

| Option | Purpose |
|--------|---------|
| `client` *(required)* | Connection options passed to `createClient` from `@libsql/client` (`url`, `authToken`, …). |
| `push` | Enable/disable Drizzle `db push` (enabled by default in development). |
| `migrationDir` | Custom migrations directory. |
| `logger` | Logger instance for Drizzle. |
| `idType` | `'number'` or `'uuid'` for ID columns. |
| `transactionOptions` | `SQLiteTransactionConfig`, or `false` to disable transactions. |
| `localesSuffix` | Localized-fields table suffix (default `'_locales'`). |
| `relationshipsSuffix` | Relationships table suffix (default `'_rels'`). |
| `versionsSuffix` | Versions table suffix (default `'_v'`). |
| `autoIncrement` | Enable SQLite `AUTOINCREMENT` for primary keys. |
| `allowIDOnCreate` | Allow passing custom IDs on create. |
| `blocksAsJSON` | Store blocks as JSON instead of relational structure. |
| `busyTimeout` | Max ms to wait when the DB is locked (default `0`). |
| `wal` | Enable Write-Ahead Logging for performance/concurrency. |
| `beforeSchemaInit` | Drizzle hook run before schema build. |
| `afterSchemaInit` | Drizzle hook run after schema build. |
| `generateSchemaOutputFile` | Override generated schema file path. |

### WAL mode

```typescript
db: sqliteAdapter({
  wal: true, // optionally configure journalSizeLimit, synchronous, etc.
  client: { url: process.env.DATABASE_URL },
})
```

### Drizzle access

```bash
npx payload generate:db-schema
```

```typescript
import { posts } from './payload-generated-schema'
import { eq, sql, and } from '@payloadcms/db-sqlite/drizzle'

const all = await payload.db.drizzle.query.posts.findMany()

const result = await payload.db.drizzle
  .select()
  .from(posts)
  .where(and(eq(posts.id, 50), sql`lower(${posts.title}) = 'example'`))
```

Tables/relations available via `payload.db.tables` and `payload.db.relations`.

### Cloudflare D1

```typescript
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'

db: sqliteD1Adapter({
  binding: cloudflare.env.D1,
  readReplicas: 'first-primary', // experimental
})
```

### Gotchas
- **Transactions are disabled by default** in SQLite. Enable with `transactionOptions: {}`.
- Columns/tables added via `beforeSchemaInit`/`afterSchemaInit` won't appear in generated schema files unless manually added or via `adapter.rawTables`.
- Point Field not yet supported.

---

## 5. Migrations

Migrations are central to the Postgres/SQLite (relational) workflow. For MongoDB they are optional — only needed to transform existing documents between schema versions.

### CLI commands

Run via `npm run payload <command>` (requires a `payload` script in `package.json`).

| Command | What it does |
|---------|--------------|
| `payload migrate` | Run any migrations that have not yet been run. |
| `payload migrate:create [name]` | Generate a new migration file (auto-timestamped if unnamed). |
| `payload migrate:status` | Print a table of run vs. pending migrations. |
| `payload migrate:down` | Roll back the **last batch** of migrations. |
| `payload migrate:refresh` | Roll back all run migrations, then run them again. |
| `payload migrate:reset` | Roll back all migrations. |
| `payload migrate:fresh` | Drop all entities from the database and re-run all migrations from scratch. |

`migrate:create` flags:
- `--skip-empty` — skip schema-change prompts (useful in CI).
- `--force-accept-warning` — auto-accept all prompts.

### Migration file structure

Stored in `./src/migrations` by default (configurable via the adapter's `migrationDir`).

```typescript
import { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/your-db-adapter'

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  // Perform changes to your database here.
  // You have access to `payload` as an argument, and
  // everything is done in TypeScript.
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  // Do whatever you need to revert changes if the `up` function fails
}
```

- Each migration runs inside its **own transaction**; on error the transaction aborts and nothing persists; on success it commits automatically.
- Pass `req` to Local API calls / `payload.db.*` methods so they run inside the migration's transaction.
- For raw DB access, use the adapter-specific API: Mongoose `session` (MongoDB), `payload.db.drizzle.execute()` (Postgres), `payload.db.drizzle.run()` (SQLite).

### Dev vs. production behavior

**Relational (Postgres / SQLite):**
- **Development:** Drizzle **push mode** auto-syncs schema changes to your local DB (enabled by default, recommended). No need to run migrations locally while iterating.
- **Production:** Migrations are required. Typical flow:
  1. Build features locally with push mode on.
  2. Run `payload migrate:create` to generate SQL from config changes.
  3. Have your build/CI step run `payload migrate` before deploy.

  Example `package.json`:
  ```json
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "payload": "cross-env NODE_OPTIONS=--no-deprecation payload",
    "ci": "payload migrate && pnpm build"
  }
  ```
- **Do not mix push mode and migrations on the same local database** — Payload throws an error if it detects this.

**MongoDB:** migrations optional; run locally or point at production via its connection string only when transforming existing documents.

### Running migrations in production

**At build time (recommended):** configure CI to run `payload migrate` before the build. No code changes needed.

**At runtime (long-running servers only, not serverless):** pass migrations to the adapter so pending ones run on init in production:

```typescript
import { migrations } from './migrations'
import { buildConfig } from 'payload'

export default buildConfig({
  db: postgresAdapter({
    prodMigrations: migrations,
  }),
})
```

Warning: this slows serverless cold starts — use only for persistent services.

### Gotchas
1. **Environment-specific config:** migrations generated in development may miss production-only settings. Temporarily enable production env vars locally when generating, or hand-edit the file.
2. **Push-mode conflict:** running push mode + migrations against the same dev DB errors out.
3. **Postgres requires migrations for non-dev** — push alone won't sync production.
4. **Always review generated migrations** before committing.

---

## 6. Transactions

Transactions are an all-or-nothing commit mechanism. They are **enabled by default for all data-changing operations** on databases that support them.

### How Payload uses them
- When a request hits Payload, it automatically opens a new transaction and stores its identifier on `req.transactionID`.
- Pass that same `req` through nested operations to keep them in one atomic unit.

### Using transactions in hooks

```typescript
const afterChange: CollectionAfterChangeHook = async ({ req }) => {
  await req.payload.create({
    req,
    collection: 'my-slug',
    data: { some: 'data' },
  })
}
```

**Gotcha:** an **unawaited** async operation that reuses the same `req` won't trigger rollback on failure. For fire-and-forget work, **omit `req`** so it runs outside the transaction.

### Direct transaction control

```typescript
const transactionID = await payload.db.beginTransaction()
try {
  await payload.update({
    collection: 'posts',
    req: { transactionID },
    // ...
  })
  await payload.db.commitTransaction(transactionID)
} catch (error) {
  await payload.db.rollbackTransaction(transactionID)
}
```

- `payload.db.beginTransaction()` → returns a transaction ID.
- `payload.db.commitTransaction(transactionID)` → finalize.
- `payload.db.rollbackTransaction(transactionID)` → discard.

### Disabling transactions

**Adapter-level:** pass `transactionOptions: false` to the adapter config.

**Per-request:** add `disableTransaction: true` to a Local API call:

```typescript
await payload.update({
  collection: 'posts',
  disableTransaction: true,
  // ...
})
```

### Support by database
- **MongoDB:** supported, but requires a **replica set** connection.
- **PostgreSQL:** supported by default.
- **SQLite:** **disabled by default** — enable with `transactionOptions: {}`.

---

## 7. Indexes

### Field-level index

```typescript
{
  name: 'title',
  type: 'text',
  index: true,
}
```

`id`, `createdAt`, and `updatedAt` are indexed automatically.

### Unique constraint

```typescript
{
  name: 'email',
  type: 'text',
  unique: true,
}
```

Creates a collection-wide unique index, preventing duplicate values across all documents.

### Compound indexes (Collection Config `indexes`)

```typescript
indexes: [
  {
    fields: ['title', 'createdAt'],
    unique: true, // optional
  },
]
```

### Gotchas
- **Nested uniqueness:** `unique: true` on a field inside an array/block creates an index on the dotted path (e.g. `items.key`) across the **entire collection**, not per-document. To enforce uniqueness within a single document's array, use custom validation instead.
- **MongoDB sparse indexes:** a nested field with `index: true`/`unique: true` **and** `required: true` becomes **non-sparse**; documents missing that array share a `null` value and collide with duplicate-key errors. Remove `required: true` to restore sparse indexing.
- **Locale index proliferation:** indexing a localized field creates one index per locale (`slug.en`, `slug.da-dk`, …). With many locales/indexed fields you can hit MongoDB's per-collection index limit.
