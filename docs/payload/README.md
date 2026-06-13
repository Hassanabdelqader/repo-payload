# Payload CMS v3 — Local Reference Docs

A distilled, code-heavy reference for **Payload CMS v3** (the Next.js-native version:
packages under `@payloadcms/*`, config in `payload.config.ts`, Next.js App Router).
Built by crawling the official docs at <https://payloadcms.com/docs>.

> These files are the **source of truth for this project**. Before writing or changing
> Payload code (config, collections, fields, access, hooks, APIs…), read the relevant
> file below instead of guessing the API. If something isn't covered here, fetch the
> matching page from <https://payloadcms.com/docs> and, if useful, add it here.

## Index

| # | File | Topics |
|---|------|--------|
| 01 | [`01-getting-started.md`](01-getting-started.md) | What is Payload, use cases, core concepts, installation, bootstrap (`create-payload-app`), project layout |
| 02 | [`02-configuration.md`](02-configuration.md) | `buildConfig`, all top-level options, config file location, environment variables (`PAYLOAD_SECRET`, `DATABASE_URI`) |
| 03 | [`03-collections-globals.md`](03-collections-globals.md) | `CollectionConfig`, `GlobalConfig`, admin options, when to use a Collection vs a Global |
| 05 | [`05-fields.md`](05-fields.md) | Shared field options + every field type (array, blocks, relationship, richText, upload, …) |
| 06 | [`06-access-control.md`](06-access-control.md) | Access function signature, collection/global/field access, role-based patterns |
| 07 | [`07-authentication.md`](07-authentication.md) | `auth: true` options, auth operations, cookie/JWT/API-key/custom strategies, token data |
| 08 | [`08-hooks.md`](08-hooks.md) | Collection / global / field hooks, execution order, args matrix, `context` |
| 09 | [`09-database.md`](09-database.md) | MongoDB vs Postgres vs SQLite adapters, migrations, transactions, indexes |
| 10 | [`10-apis.md`](10-apis.md) | Local API (`getPayload`), every operation + common args, REST API, GraphQL, custom endpoints |
| 11 | [`11-queries.md`](11-queries.md) | `where` operators, sort, depth, select, pagination (`PaginatedDocs`) |
| 12 | [`12-admin-panel.md`](12-admin-panel.md) | Admin config, routes, CSS/SCSS, all React hooks, metadata, preferences, preview |
| 13 | [`13-custom-components.md`](13-custom-components.md) | Server vs Client components, import map, root/view/field component slots |
| 14 | [`14-rich-text-lexical.md`](14-rich-text-lexical.md) | Lexical editor config, features, converters (JSX/HTML/Markdown), blocks, custom features, Slate migration |
| 15 | [`15-uploads.md`](15-uploads.md) | `upload: true` options, image sizes/crop/focal point, cloud storage adapters (S3, Vercel Blob, GCS, Azure, R2) |
| 16 | [`16-versions-localization.md`](16-versions-localization.md) | Versions, drafts, autosave, localization (`locales`), i18n |
| 17 | [`17-jobs-queue.md`](17-jobs-queue.md) | Tasks, workflows, queueing/running jobs, queues, schedules (cron) |
| 18 | [`18-email-typescript.md`](18-email-typescript.md) | Email adapters (`sendEmail`), TypeScript generated types (`generate:types`) |
| 19 | [`19-plugins.md`](19-plugins.md) | Plugin pattern, building your own, official plugins (form-builder, seo, search, multi-tenant, stripe, …) |
| 20 | [`20-deployment-production.md`](20-deployment-production.md) | Production deploy, Docker, building without a DB, preventing abuse, performance |

## Conventions captured across these docs

- **Payload v3 is Next.js-native.** The config lives at `payload.config.ts` and the Admin
  Panel mounts under the `app/(payload)/` route group. Server-only by default; client
  components need `'use client'`.
- **Everything flows from the config.** Collections/Globals/Fields you declare auto-generate
  the database schema, the Local API, the REST API, and the GraphQL API.
- **`overrideAccess` defaults to `true` in the Local API** — it *bypasses* access control.
  Pass `overrideAccess: false` + a `user` to enforce it.
- **Regenerate types after schema changes:** `payload generate:types` → `payload-types.ts`.
- **Regenerate the import map after adding custom components:** `payload generate:importmap`.

_Last crawled: 2026-06-13. Verify against the live docs if an API looks stale._
