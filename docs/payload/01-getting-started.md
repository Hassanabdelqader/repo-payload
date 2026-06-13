> Source:
> - https://payloadcms.com/docs/getting-started/what-is-payload
> - https://payloadcms.com/docs/getting-started/use-cases
> - https://payloadcms.com/docs/getting-started/concepts
> - https://payloadcms.com/docs/getting-started/installation

# Payload CMS v3 — Getting Started

## What Is Payload

Payload is an open-source, TypeScript-first **fullstack Next.js framework** (often described as "the Next.js fullstack framework"). It is a code-first, config-driven platform: you write a single config object and Payload auto-generates the entire backend and admin UI around it.

From one config Payload generates:

- **Admin Panel** — an auto-generated, type-safe React UI built on Next.js (App Router).
- **Database** — with schema and migrations (MongoDB, Postgres, or SQLite).
- **REST API** — mounted at `/api`.
- **GraphQL API** — with a Playground at `/api/graphql-playground`.
- **Authentication** — user accounts for the Admin Panel and external apps.
- **Access control** — at the document, field, and operation level.
- **File storage / uploads** — image resizing, focal-point cropping.

### Key differentiators

- **Code-based configuration** — the schema lives in version-controlled TypeScript, fully extensible.
- **Native Next.js integration** — installs directly into a Next.js App Router project; the Local API can be called from React Server Components with no HTTP overhead.
- **Full ownership / no vendor lock-in** — self-hosted, open-source, deployable anywhere.
- **TypeScript foundation** — generated types give end-to-end type safety and IDE autocompletion.
- **You own the database** — direct support for MongoDB and Postgres (and SQLite).

## Use Cases

| Use case | Description |
|----------|-------------|
| **Headless CMS** | Pair with a Next.js front end. Features for the dev/marketer workflow: Live Preview, redirects, form builders, visual editing, static A/B testing. |
| **Enterprise / internal tools** | Out-of-the-box auth (incl. SSO), access control, REST/GraphQL endpoints, DB migrations, and admin UI — removes backend plumbing for internal software. |
| **Headless E-Commerce** | Build storefronts in Next.js while managing products, catalogs, page content, and media in one unified backend (no separate CMS + commerce platforms). |
| **Digital Asset Management (DAM)** | Folder-based organization, file versioning, bulk upload, and media access control — assets and content in one tool. |
| **Full-stack TypeScript app framework** | General-purpose framework for custom business logic and data ownership beyond traditional CMS needs. |

## Core Concepts

| Concept | Definition |
|---------|------------|
| **Config** | A deeply typed JavaScript object that drives everything Payload does — the central piece of every project. |
| **Collections** | A group of records (Documents) that share a schema. The most common way to model data. |
| **Globals** | Like Collections, but for content that has only one of — settings, navigation, footer, etc. |
| **Fields** | The building blocks of Payload — they define your schema and auto-generate the matching Admin UI. |
| **Hooks** | Run side effects at specific points in the Document lifecycle (before read, after create, and more). |
| **Authentication** | A secure, portable user-account system for both the Admin Panel and external applications. |
| **Access Control** | Decide who can read, update, or delete each Document — and what they see in the Admin Panel. |
| **Admin Panel** | The auto-generated, fully type-safe React interface editors use to manage data. Built on Next.js. |
| **Database** | Pluggable architecture supporting Postgres, MongoDB, or SQLite through Database Adapters. |

### Data retrieval APIs

| API | Definition |
|-----|------------|
| **Local API** | Direct-to-database access with no HTTP overhead — call `payload.find` from any server context, including React Server Components. |
| **REST API** | Standard HTTP endpoints mounted at `/api` — full pagination, depth, and sorting. |
| **GraphQL** | Full GraphQL API with a Playground at `/api/graphql-playground`. Works with `graphql-request`, Apollo, or any client. |

The Local API is the fastest path on the server. Example:

```ts
const posts = await payload.find({
  collection: 'posts',
  where: { status: { equals: 'published' } },
  depth: 1,
})
```

## Requirements

| Requirement | Version / notes |
|-------------|-----------------|
| **Node.js** | `>= 20.9.0` |
| **Next.js** | `15.2.9`–`15.2.x`, `15.3.9`–`15.3.x`, `15.4.11`–`15.4.x`, or `16.2.6+` |
| **Package manager** | pnpm (preferred), npm, or yarn 2+ (yarn 1.x unsupported) |
| **Database** | MongoDB, Postgres, or SQLite via the matching adapter |

## Bootstrapping a Project

### Quick start (recommended)

```bash
npx create-payload-app
```

This scaffolds a project interactively. You choose a template (e.g. the **blank** template or the **website** template) and a database adapter. The website template ships with a full Next.js front end, blog/pages collections, and SEO/redirects; the blank template is a minimal starting point.

### Manual installation

**1. Install core packages:**

```bash
pnpm i payload @payloadcms/next
```

Optional packages (rich text editor, image processing, GraphQL):

```bash
pnpm i @payloadcms/richtext-lexical sharp graphql
```

**2. Install a database adapter (choose one):**

```bash
pnpm i @payloadcms/db-mongodb
pnpm i @payloadcms/db-postgres
pnpm i @payloadcms/db-sqlite
```

**3. Copy the Payload files** from the Blank Template on GitHub into `app/(payload)/`.

**4. Wrap your Next.js config** with `withPayload`:

```javascript
import { withPayload } from '@payloadcms/next/withPayload'

const nextConfig = {}

export default withPayload(nextConfig)
```

> Gotcha: Payload is a fully ESM project. Your `next.config` must be ESM — either set `"type": "module"` in `package.json` or use a `.mjs` file extension.

**5. Create `payload.config.ts`:**

```typescript
import sharp from 'sharp'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { buildConfig } from 'payload'

export default buildConfig({
  editor: lexicalEditor(),
  collections: [],
  secret: process.env.PAYLOAD_SECRET || '',
  db: mongooseAdapter({
    url: process.env.DATABASE_URL || '',
  }),
  sharp,
})
```

**6. Add the `@payload-config` path alias** to `tsconfig.json`:

```json
{
  "compilerOptions": {
    "paths": {
      "@payload-config": ["./payload.config.ts"]
    }
  }
}
```

### Folder layout

Payload routes live in a `(payload)` route group alongside your own app's route group:

```
app/
├─ (payload)/      // Payload-generated files (admin UI + API routes)
│   └─ ...
├─ (my-app)/       // Your application's files
│   └─ ...
```

### Running

Run the Next.js dev script, then open the admin panel to create the first user:

```bash
pnpm dev   # or: npm run dev
```

Admin panel: `http://localhost:3000/admin`

### Typical npm scripts

Generated projects expose Next.js scripts plus the Payload CLI:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "payload": "payload",
    "generate:types": "payload generate:types"
  }
}
```

Run Payload CLI commands via `pnpm payload <command>` (e.g. `pnpm payload generate:types`, `pnpm payload migrate`).
