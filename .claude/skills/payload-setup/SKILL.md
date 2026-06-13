---
name: payload-setup
description: Bootstrap or install Payload CMS v3 in this project (create-payload-app or manual install into an existing Next.js app), wire up the config, database adapter, and admin route. Use when the user wants to initialize/scaffold a new Payload project, add Payload to a Next.js app, or set up payload.config.ts, the DB adapter, or env vars for the first time.
---

# Set up a Payload CMS v3 project

Full reference: [`docs/payload/01-getting-started.md`](../../../docs/payload/01-getting-started.md)
and [`docs/payload/02-configuration.md`](../../../docs/payload/02-configuration.md).

## 1. Confirm the path with the user

Ask (only if unclear):
- **Fresh project vs. add to existing Next.js app?**
- **Which database?** MongoDB (easiest, document-based) or Postgres/SQLite (relational, needs
  migrations). See `docs/payload/09-database.md` to pick.
- **A template?** `blank` (minimal) or `website` (blog/pages starter).

## 2a. Fresh project — scaffold

```bash
npx create-payload-app@latest
# or pin a template/db:
npx create-payload-app@latest my-app --template blank --db mongodb
```

Requirements: Node `>=20.9.0`, a compatible Next.js version (see getting-started doc).

## 2b. Existing Next.js app — manual install

Install core + the chosen DB adapter + an editor:

```bash
npm i payload @payloadcms/next @payloadcms/richtext-lexical
# one DB adapter:
npm i @payloadcms/db-mongodb        # OR @payloadcms/db-postgres  / @payloadcms/db-sqlite
```

Then:
1. Wrap `next.config.ts` with `withPayload` (ESM-only — config is `.ts`/`.mts`).
2. Create `payload.config.ts` (see step 3) and the `@payload-config` tsconfig path alias.
3. Add the Admin Panel + API route files under `app/(payload)/` (the template/CLI generates
   these — copy them from `create-payload-app` output or the docs).

## 3. Minimal `payload.config.ts`

```ts
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { fileURLToPath } from 'url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  admin: { user: 'users' },
  collections: [/* import your collections here */],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  db: mongooseAdapter({ url: process.env.DATABASE_URI || '' }),
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
```

## 4. Environment

Create `.env`:

```
PAYLOAD_SECRET=<long-random-string>
DATABASE_URI=<mongodb-or-postgres-connection-string>
```

## 5. Scripts & first run

Ensure `package.json` has `"dev": "next dev"`, `"build": "next build"`, and a payload bin
alias (`"payload": "payload"`). Then:

```bash
npm run dev               # visit /admin to create the first user
npx payload generate:types
```

## 6. Record the decision

Add the chosen database, auth model, and deploy target to a **"Project decisions"** section
in the root `CLAUDE.md` so future agents inherit them.
