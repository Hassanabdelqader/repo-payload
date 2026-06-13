# CLAUDE.md — Payload CMS Project

This is a **Payload CMS v3** project (Next.js-native: `@payloadcms/*` packages, config in
`payload.config.ts`, Next.js App Router). The repo is currently a clean slate — when you
scaffold or extend it, follow the reference and conventions below.

## 📚 Read the local docs first

A complete, distilled Payload v3 reference lives in [`docs/payload/`](docs/payload/README.md).
**Before writing or changing any Payload code, open the matching reference file** instead of
recalling the API from memory — Payload's API surface is large and version-sensitive.

Start at [`docs/payload/README.md`](docs/payload/README.md) for the full index. Quick map:

| If you're working on… | Read |
|---|---|
| Project setup / bootstrap | `docs/payload/01-getting-started.md` |
| The Payload config / env vars | `docs/payload/02-configuration.md` |
| Collections & Globals | `docs/payload/03-collections-globals.md` |
| Field types & options | `docs/payload/05-fields.md` |
| Access control / permissions | `docs/payload/06-access-control.md` |
| Authentication | `docs/payload/07-authentication.md` |
| Hooks (lifecycle logic) | `docs/payload/08-hooks.md` |
| Database / migrations | `docs/payload/09-database.md` |
| Local / REST / GraphQL APIs | `docs/payload/10-apis.md` |
| Querying (`where`, sort, depth) | `docs/payload/11-queries.md` |
| Admin panel & React hooks | `docs/payload/12-admin-panel.md` |
| Custom admin components | `docs/payload/13-custom-components.md` |
| Rich text (Lexical) | `docs/payload/14-rich-text-lexical.md` |
| Uploads & cloud storage | `docs/payload/15-uploads.md` |
| Versions / drafts / localization | `docs/payload/16-versions-localization.md` |
| Jobs queue / cron | `docs/payload/17-jobs-queue.md` |
| Email & TypeScript types | `docs/payload/18-email-typescript.md` |
| Plugins | `docs/payload/19-plugins.md` |
| Deployment / production | `docs/payload/20-deployment-production.md` |

If the docs don't cover something, fetch the matching page from
<https://payloadcms.com/docs>, and add what you learn back into `docs/payload/`.

## 🛠 Skills

Invocable workflows live in `.claude/skills/` — prefer them for common tasks:

- **`payload-setup`** — bootstrap / install Payload in this repo.
- **`payload-add-collection`** — scaffold a new collection (fields, access, hooks, types).
- **`payload-field-picker`** — choose the right field type for a requirement.

## 🤖 Specialist agents

Delegate to the senior (10+ yr JS/TS) specialist agents in `.claude/agents/`. **Builders** do the
work; **feature experts** go deep on one subsystem; **testers** prove it works; **reviewers** vet
it before merge.

### Builders (broad)

| Agent | Use for |
|---|---|
| `payload-backend-engineer` | Collections, globals, fields, access control, hooks, config, Local/REST/GraphQL APIs, auth, jobs, plugins |
| `payload-frontend-engineer` | Next.js App Router site consuming Payload — data fetching, rendering rich text/blocks, live preview, SEO |
| `payload-admin-customizer` | Custom admin components/views, React hooks, import map, CSS/SCSS theming |
| `payload-database-engineer` | DB adapter choice/config, migrations, transactions, indexes, performance |

### Feature experts (deep specialists)

| Agent | Feature |
|---|---|
| `payload-access-control-expert` | Access control / RBAC / row-level security |
| `payload-auth-expert` | Authentication, strategies, sessions, API keys |
| `payload-fields-expert` | Field/content data modeling & validation |
| `payload-hooks-expert` | Lifecycle hooks & business logic |
| `payload-api-expert` | Local/REST/GraphQL APIs, custom endpoints, querying |
| `payload-richtext-lexical-expert` | Lexical rich text & converters |
| `payload-uploads-expert` | Uploads, media, image processing, cloud storage |
| `payload-versions-drafts-expert` | Versions, drafts, autosave, scheduled publish |
| `payload-localization-i18n-expert` | Localization & admin i18n |
| `payload-jobs-queue-expert` | Jobs queue, tasks, workflows, cron |
| `payload-email-expert` | Email adapters, transactional & auth emails |
| `payload-live-preview-expert` | Live preview & draft-mode integration |

### Testers

| Agent | Use for |
|---|---|
| `payload-qa-engineer` | End-to-end browser testing via the **Playwright MCP** (admin + frontend flows) |
| `payload-integration-test-engineer` | Vitest/Jest integration & unit tests for Local API, hooks, access, jobs |
| `payload-api-test-engineer` | HTTP-level REST/GraphQL endpoint tests (status, shape, auth, access) |

### Reviewers (read-only)

| Agent | Use for |
|---|---|
| `payload-code-reviewer` | General correctness, types, quality, best practices |
| `payload-security-reviewer` | Security audit — access holes, auth, secrets, uploads, tenancy |
| `payload-performance-reviewer` | Query efficiency, indexes, N+1, hooks, caching |

**Official-plugin experts** (one per `@payloadcms/plugin-*`, each a 10+ yr specialist; reference `docs/payload/19-plugins.md`):

| Agent | Plugin |
|---|---|
| `payload-plugin-form-builder-expert` | `@payloadcms/plugin-form-builder` — dynamic admin-built forms + submissions |
| `payload-plugin-seo-expert` | `@payloadcms/plugin-seo` — meta fields, previews, frontend tags |
| `payload-plugin-search-expert` | `@payloadcms/plugin-search` — synced search index collection |
| `payload-plugin-nested-docs-expert` | `@payloadcms/plugin-nested-docs` — parent/child trees, breadcrumbs, URLs |
| `payload-plugin-redirects-expert` | `@payloadcms/plugin-redirects` — managed 301/302 redirects |
| `payload-plugin-multi-tenant-expert` | `@payloadcms/plugin-multi-tenant` — tenant scoping & isolation |
| `payload-plugin-stripe-expert` | `@payloadcms/plugin-stripe` — Stripe sync, webhooks, billing |
| `payload-plugin-import-export-expert` | `@payloadcms/plugin-import-export` — CSV/JSON bulk import/export |
| `payload-plugin-mcp-expert` | `@payloadcms/plugin-mcp` — expose content to AI via MCP (≠ the Playwright MCP) |
| `payload-plugin-sentry-expert` | `@payloadcms/plugin-sentry` — error/perf monitoring |

## 🔌 MCP servers

- **`playwright`** (defined in `.mcp.json`, enabled in `.claude/settings.local.json`) — browser
  automation for testing. The `payload-qa-engineer` agent drives it. First run downloads a
  browser via `npx @playwright/mcp@latest`.

## ⚠️ Critical conventions & gotchas

- **The config is the source of truth.** Collections/Globals/Fields auto-generate the DB
  schema, Local API, REST API, and GraphQL API. Don't hand-write what the config generates.
- **`overrideAccess` defaults to `true` in the Local API** — it *bypasses* access control.
  To enforce permissions in your own code, pass `overrideAccess: false` and a `user`.
- **After changing the schema**, run `payload generate:types` (updates `payload-types.ts`)
  and import the generated types rather than redeclaring shapes.
- **After adding/removing custom admin components**, run `payload generate:importmap`.
- **Server vs client:** admin components are React Server Components by default; add
  `'use client'` only where you need browser interactivity / Payload's client hooks.
- **Required env:** `PAYLOAD_SECRET` and `DATABASE_URI` (see `docs/payload/02-configuration.md`).
- **Pick the DB adapter deliberately:** MongoDB (`@payloadcms/db-mongodb`, document) vs
  Postgres/SQLite (Drizzle, relational — needs migrations). See `docs/payload/09-database.md`.

## House rules for working here

- Match the existing code style and the patterns shown in the reference files.
- When you add a real, project-specific decision (chosen DB, auth model, deploy target),
  record it here under a new "Project decisions" section so future agents inherit it.
- Keep `docs/payload/` accurate — update it when you discover the live docs have changed.
