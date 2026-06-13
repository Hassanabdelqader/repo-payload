# CONTEXT — Multi-Tenant Platform (Payload v3 + Next.js)

> Handoff doc. Read this top-to-bottom and you can run, extend, and reason about the whole
> system without re-exploring the codebase.

---

## 1. What was built

A **multi-tenant platform** on Payload CMS v3 (Next.js App Router, Postgres). One deployment
hosts many isolated **tenants**; each tenant can be a **landing page**, a **CMS**, an
**e-commerce store**, or any combination. A single **global admin** manages the whole platform
and every tenant's lifecycle; each tenant has its own admins/editors who manage only their own
space.

Implemented end-to-end and verified:
- **Global admin** (`super-admin`): full control; creates tenants; sets tenant status
  (active / suspended / deactivated); the Tenants list view is the management dashboard.
- **Tenants**: `status` + `features` (`landing`/`cms`/`ecommerce`); fully data-isolated.
- **Tenant admins / editors**: manage only their tenant's content; tenant-admins also manage
  their tenant's users.
- **Status enforcement**: suspended/deactivated tenants' users cannot log in, and their public
  sites return "unavailable".
- **Public sites** at `/sites/<tenant-slug>` (pages, blog, shop) gated by status + features.
- **REST + Local API only** (GraphQL disabled, per requirement).
- Migrations, realistic seed data, TS strict, ESLint, and a **17-test Playwright e2e suite (all
  passing)**.

---

## 2. Architecture decisions

| Decision | Choice & why |
|---|---|
| Framework | **Payload v3.60.0** + **Next.js 15** (App Router). Payload gives auth, access control, admin UI, REST/Local API out of the box. |
| Multi-tenancy | **`@payloadcms/plugin-multi-tenant`** — battle-tested; adds a `tenant` field + scoping to chosen collections and a tenant selector in admin. |
| DB | **Postgres** (`@payloadcms/db-postgres`) on `repo-payload`, **migrations-managed** (`push: false`) so schema changes are explicit and reproducible. |
| API surface | **GraphQL disabled** (`graphQL.disable: true`); everything uses REST + Local API. |
| Auth model | One `users` collection. Global role on `users.roles` (`super-admin`); per-tenant roles on `users.tenants[]` (`tenant-admin` / `editor`). |
| Isolation | Enforced at the **data layer** (access control + plugin scoping + a write-time ownership hook), not just routing. |
| Seeding/scripts | Run with **`tsx`** (not `payload run`, which silently swallowed output and didn't persist in this environment). |
| Package manager | **pnpm** (matches the other local Payload repos; reuses the shared store). |

---

## 3. Folder & file structure

```
payload-project/
├─ src/
│  ├─ payload.config.ts            # buildConfig: collections, postgres adapter, GraphQL off, multiTenantPlugin
│  ├─ constants.ts                 # TENANT_STATUSES / TENANT_FEATURES / roles + label maps + toOptions()
│  ├─ access/
│  │  ├─ isSuperAdmin.ts           # global-admin check
│  │  └─ tenantContent.ts          # read/write/create access for tenant-scoped content
│  ├─ utilities/
│  │  ├─ getUserTenantIDs.ts       # tenant IDs a user belongs to (optionally filtered by role)
│  │  └─ extractID.ts              # relationship value -> id
│  ├─ hooks/
│  │  └─ enforceTenantFeatures.ts  # beforeValidate: auto-assign tenant + ownership isolation + feature gating
│  ├─ collections/
│  │  ├─ Tenants/index.ts          # name, slug, status, features (super-admin only writes)
│  │  ├─ Users/index.ts            # auth; roles + tenants[]; RBAC; admin-panel gating; login block
│  │  │  └─ hooks/blockSuspendedTenants.ts   # beforeLogin: block suspended/deactivated tenants
│  │  ├─ Pages/index.ts            # landing + cms (drafts on)
│  │  ├─ Posts/index.ts            # cms (drafts on)
│  │  ├─ Products/index.ts         # ecommerce (drafts on)
│  │  └─ Media/index.ts            # tenant-scoped uploads (public read)
│  ├─ lib/tenant.ts                # server helpers: getTenantBySlug / getActiveTenantBySlug / getTenant{Pages,Posts,Products}
│  ├─ app/
│  │  ├─ (payload)/...             # Payload admin + REST API route group (framework boilerplate)
│  │  └─ (app)/                    # public frontend
│  │     ├─ layout.tsx, page.tsx   # platform landing
│  │     └─ sites/[tenant]/        # tenant home, [slug] page, shop/ — status-gated
│  ├─ migrations/                  # generated SQL migrations (committed)
│  ├─ seed/index.ts                # idempotent seed (wipes + recreates)
│  └─ payload-types.ts             # GENERATED — do not edit
├─ tests/e2e/                      # Playwright specs + helpers.ts
├─ docs/payload/                   # distilled Payload v3 reference (knowledge base)
├─ .claude/                        # agents, skills, settings (project tooling)
├─ playwright.config.ts            # boots `pnpm dev`, runs serially
├─ eslint.config.mjs               # flat config: no-explicit-any, no-unused-vars, explicit-return-types, consistent-type-imports
└─ tsconfig.json                   # strict mode
```

---

## 4. How multi-tenancy works

### Routing
- **Admin**: single Payload admin at `/admin`. The multi-tenant plugin adds a "Filter by Tenant"
  selector; data lists are scoped to the logged-in user's tenant(s). Super-admins see all.
- **Public sites**: slug-based at **`/sites/<tenant-slug>`** (`src/app/(app)/sites/[tenant]/`).
  - `/sites/<slug>` → tenant home (lists Pages, Blog, and a Shop link per enabled features)
  - `/sites/<slug>/<page-slug>` → a published Page
  - `/sites/<slug>/shop` → published Products (only if `ecommerce` enabled)
  - (`tenants.domain` exists for future domain-based routing; slug routing is what's wired now.)

### Isolation strategy (defense in depth)
1. **Plugin scoping** — `pages`/`posts`/`products`/`media` get a `tenant` field; the plugin
   constrains queries to the user's tenant(s). `userHasAccessToAllTenants` returns true for
   super-admins.
2. **Access control** (`src/access/tenantContent.ts`) — read/update/delete return a
   `{ tenant: { in: <user's tenant ids> } }` query constraint; create requires tenant membership.
3. **Write-time ownership + features** (`src/hooks/enforceTenantFeatures.ts`, `beforeValidate`) —
   for non-super-admins: auto-assigns the user's tenant when omitted, **rejects content targeting
   a tenant the user doesn't belong to**, and **rejects content for a feature the tenant doesn't
   have**. Trusted server contexts (seed / no `req.user`) and super-admins bypass.
4. **Public rendering** uses the Local API server-side and explicitly filters by tenant +
   `status === 'active'` + `_status === 'published'` (`src/lib/tenant.ts`).

### Status enforcement (`active` / `suspended` / `deactivated`)
- **Login**: `beforeLogin` hook (`blockSuspendedTenants`) throws 403 if a non-super-admin's
  tenants are all non-active.
- **Admin panel**: `users.access.admin` denies entry to tenant users with no active tenant.
- **Public site**: route handlers render an "unavailable" view when the tenant isn't active.
- Only the global admin can change `tenants.status` (Tenants update is super-admin-only).

---

## 5. Roles & access control

| Role | Where stored | Can do |
|---|---|---|
| `super-admin` (global admin) | `users.roles` | Everything: manage all tenants (status/features), all users, all content. Bypasses tenant scoping. |
| `tenant-admin` | `users.tenants[].roles` | Manage their tenant's content **and** create/manage users within their tenant. Cannot change tenant status/features. |
| `editor` | `users.tenants[].roles` | Manage their tenant's content only. Cannot manage users. |

- Granting the global `super-admin` role is itself restricted to super-admins (field-level access
  on `users.roles`).
- Key helpers: `isSuperAdmin(user)`, `getUserTenantIDs(user, role?)`.

---

## 6. How to run everything

Prereqs: Node ≥ 20.9, pnpm, Postgres reachable at the `DATABASE_URI` in `.env`
(`postgres://postgres:admin@127.0.0.1:5432/repo-payload`), and `PAYLOAD_SECRET` set.

```bash
pnpm install

# Database
pnpm migrate:create <name>   # generate a migration after schema changes
pnpm migrate                 # apply migrations
pnpm migrate:status          # list applied/pending

# Seed (idempotent — wipes then recreates all data)
pnpm seed

# Quality gates
pnpm typecheck               # tsc --noEmit (strict)
pnpm lint                    # eslint src   (pnpm lint:fix to auto-fix)

# App
pnpm dev                     # http://localhost:3000  (admin at /admin)

# End-to-end tests (auto-starts the dev server; assumes DB is seeded)
pnpm exec playwright install chromium   # first time only
pnpm test:e2e                # 17 tests
pnpm exec playwright show-report        # view HTML report
```

### Seeded accounts (password for all: `Test1234!`)
| Account | Role |
|---|---|
| `superadmin@platform.test` | Global admin (super-admin) |
| `<slug>-admin@platform.test` | Tenant admin |
| `<slug>-editor@platform.test` | Tenant editor |

### Seeded tenants
| Slug | Features | Status |
|---|---|---|
| `acme` | landing | active |
| `bright` | cms | active |
| `shoply` | ecommerce | active |
| `omni` | landing + cms + ecommerce | active |
| `paused` | cms + ecommerce | **suspended** |
| `gone` | landing | **deactivated** |

---

## 7. Test coverage (all 17 passing)

- **Global admin**: UI login → dashboard; Tenants list shows all tenants.
- **Tenant lifecycle**: create → suspend → activate → deactivate (REST).
- **Tenant admin**: UI login; create content auto-assigned to own tenant.
- **Access blocking**: suspended & deactivated admins can't log in; their public sites are
  unavailable; an active site loads.
- **Isolation**: a tenant admin only sees their own content; cannot read another tenant's doc by
  id; cannot create content for another tenant.
- **Roles**: editor can't create users; tenant-admin can; editor can create content;
  non-super-admin can't self-grant `super-admin`.

---

## 8. Known limitations / future work

- **`payload run` doesn't work in this environment** (swallows stdout, didn't persist). The
  `seed` script uses `tsx` instead. If you add CLI scripts, use `tsx`.
- **Routing is slug-based** (`/sites/<slug>`). Domain-based routing (the `tenants.domain` field)
  is not wired — add Next middleware/rewrites to map hostnames → tenants if needed.
- **Media is publicly readable** (so images render on public sites). If tenants need private
  assets, add per-tenant read access + signed URLs / a storage adapter.
- **Rich text isn't rendered on the public frontend** yet (pages show title + placeholder). Wire
  `@payloadcms/richtext-lexical/react`'s `RichText` to render `content`.
- **No e-commerce checkout/orders** — Products are catalog-only. Add an `orders` collection +
  payment flow (see `docs/payload/19-plugins.md` → Stripe) if commerce is required.
- **Dashboard = Tenants list view.** Functional for manage/suspend/activate/deactivate, but a
  custom stats widget (`admin.components.beforeDashboard`) could be added (kept out to reduce
  surface area / import-map complexity).
- **Email** uses the console adapter (dev). Configure a real adapter for verification/password
  emails (`docs/payload/18-email-typescript.md`).
- Lifecycle e2e cleans up after itself; other specs create incidental rows. Re-run `pnpm seed`
  for a pristine state.

---

## 9. Notes & recommendations for the next dev

- **The config is the source of truth.** Schema changes → `pnpm generate:types` →
  `pnpm migrate:create <name>` → `pnpm migrate`. Don't hand-edit `payload-types.ts` or
  `src/migrations/*`.
- **After adding custom admin components**, run `pnpm generate:importmap`.
- **Import rule**: in the config graph (collections/access/hooks/utilities/payload.config) use
  **relative imports** for runtime values — the Payload CLI doesn't resolve the `@/*` alias for
  value imports (only `import type` from `@payload-types` is safe, since types are erased). The
  Next.js frontend (`src/app`, `src/lib`) can use `@/*`.
- **Adding a tenant-scoped collection**: add it to `collections[]`, add it to the
  `multiTenantPlugin({ collections: { ... } })` map, give it `tenantContent*` access, and add
  `enforceTenantFeatures([...])` if it's feature-gated.
- **Specialist agents & reference docs** live in `.claude/agents` and `docs/payload/` — use them
  (e.g. `payload-access-control-expert`, `payload-plugin-multi-tenant-expert`).
- **Security invariant to preserve**: never loosen `enforceTenantFeatures` ownership check or the
  `tenantContent` access constraints without re-running `tests/e2e/isolation.spec.ts`.
