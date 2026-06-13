> Source: https://payloadcms.com/docs/plugins/overview, https://payloadcms.com/docs/plugins/build-your-own, https://payloadcms.com/docs/plugins/form-builder, https://payloadcms.com/docs/plugins/seo, https://payloadcms.com/docs/plugins/search, https://payloadcms.com/docs/plugins/nested-docs, https://payloadcms.com/docs/plugins/redirects, https://payloadcms.com/docs/plugins/multi-tenant, https://payloadcms.com/docs/plugins/stripe (Payload CMS v3, fetched 2026-06-13)

# Payload CMS v3 — Plugins

Payload plugins extend or modify the Payload Config. They are functions that receive the existing config and return a modified config. Anything you can do in `payload.config.ts` (add collections, globals, fields, hooks, endpoints, admin views, `onInit`, etc.) you can do from a plugin.

Common use cases: syncing collection data to a CRM, password protection/encryption, file uploads to S3, custom admin views, or full feature sets (e-commerce, forms).

---

## 1. The `plugins` array

Add plugins to the `plugins` property of the Payload Config. It is an array of plugin functions.

```typescript
import { buildConfig } from 'payload'

const config = buildConfig({
  // ...
  plugins: [
    // Add Plugins here
  ],
})
```

### Execution order & timing (IMPORTANT)

> Payload Plugins are executed **after** the incoming config is validated, but **before** it is sanitized and has had default options merged in. After all plugins are executed, the full config with all plugins will be sanitized.

Implications:

- Plugins run in array order. Each receives the config as modified by the previous plugins.
- Because plugins run before sanitization/defaults, do not rely on default values being present in the config you receive — they may not have been merged yet.

---

## 2. The Plugin function signature

A plugin is a function that takes the existing `Config` and returns a `Config`:

```typescript
(incomingConfig: Config): Config => { ... }
```

In practice, plugins are written as **higher-order functions**: an outer function that accepts the plugin's options and returns the `(config) => config` function. This is what lets users call `myPlugin({ ...options })` inside the `plugins` array.

```typescript
import type { Config } from 'payload'

export const samplePlugin =
  (pluginOptions: PluginTypes) =>
  (incomingConfig: Config): Config => {
    let config = { ...incomingConfig }
    // Modifications happen here
    return config
  }
```

---

## 3. Build your own plugin

### The spread + modify pattern

Clone the incoming config, mutate the clone, return it. Always spread existing arrays/objects so you don't clobber what the user (or earlier plugins) already configured.

**Array properties (collections, globals):**

```typescript
config.collections = [
  ...(config.collections || []),
  newCollection,
]

config.globals = [
  ...(config.globals || []),
  newGlobal,
]
```

> It is crucial to spread the existing data correctly, else this can cause adverse behavior and conflicts with Payload Config and other plugins.

The `...(config.collections || [])` guard matters because the property may be `undefined` (config isn't sanitized/defaulted yet when plugins run).

**Object properties (hooks):**

```typescript
config.hooks = {
  ...(config.hooks || {}),
  // Add additional hooks here
}
```

**Function properties (`onInit`, `onBeforeValidate`, etc.) — cannot be spread:**

You must call the existing function first, then run your own logic, so you don't overwrite a user-provided handler:

```typescript
config.onInit = async (payload) => {
  if (incomingConfig.onInit) await incomingConfig.onInit(payload)
  // Your additional initialization code
}
```

### Plugin options type + the `enabled` flag

Define an options interface in a separate file and export it from `index.ts`. Use JSDoc so consumers see option docs in their IDE. Always provide a way to **disable the plugin without uninstalling it**:

```typescript
export interface PluginTypes {
  /**
   * Enable or disable plugin
   * @default false
   */
  enabled?: boolean
}
```

Honor the flag by returning the config unmodified when disabled (place this check at the top, after cloning):

```typescript
export const samplePlugin =
  (pluginOptions: PluginTypes) =>
  (incomingConfig: Config): Config => {
    let config = { ...incomingConfig }

    if (pluginOptions.enabled === false) {
      return config
    }

    // ...modify config...
    return config
  }
```

> Provide a way to disable the plugin without uninstalling it. Disabling a plugin in some cases will require the database schema to change, so it's helpful for users to have an easy on/off switch.

### Installing a plugin (consumer side)

```typescript
import samplePlugin from 'sample-plugin'

const config = buildConfig({
  plugins: [
    samplePlugin({
      enabled: true,
    }),
  ],
})
```

### Best practices / gotchas

- **Preserve incoming state** — always guard arrays/objects with `|| []` / `|| {}` before spreading.
- **Initialization order** — remember plugins run before defaults/sanitization.
- **Testing** — the official plugin template ships with a `/dev` folder containing an isolated Payload project for end-to-end testing (Jest), separate from `/src` (published code).
- **Publishing** — use Semantic Versioning; add the `payload-plugin` GitHub topic tag for discoverability.
- **Template layout** — root (`package.json`, `README.md`, build config), `/src` (plugin source), `/dev` (test project, not published).

---

## 4. Official plugins

All official plugins are scoped under `@payloadcms/`. Each is a function added to the `plugins` array.

---

### `@payloadcms/plugin-form-builder`

**What it does:** Lets admins build and manage custom forms in the Admin Panel without hard-coding. Adds `forms` and `form-submissions` collections. Submissions are stored in the DB. Supports dynamic emails, confirmation messages, redirects, and optional payment processing.

**Key options:**

- `fields` — object enabling/configuring available field block types: `text`, `textarea`, `select`, `radio`, `email`, `state`, `country`, `checkbox`, `date`, `number`, `message`, `payment`, `upload`. Each is a boolean or a partial Block config.
- `redirectRelationships` — collection slugs available as redirect targets on confirmation pages.
- `defaultToEmail` — fallback recipient when no specific email is configured.
- `beforeEmail` — hook run after emails are prepared but before sending (custom HTML templates).
- `formOverrides` — overrides for the `forms` collection config.
- `formSubmissionOverrides` — overrides for the `form-submissions` collection config.
- `handlePayment` — hook to integrate third-party payment processing on submission.
- `uploadCollections` — (under the `upload` field) upload-enabled collection slugs; required when using the upload field.

```typescript
import { buildConfig } from 'payload'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'

const config = buildConfig({
  collections: [{ slug: 'pages', fields: [] }],
  plugins: [
    formBuilderPlugin({
      fields: {
        text: true,
        textarea: true,
        select: true,
        radio: true,
        email: true,
        state: true,
        country: true,
        checkbox: true,
        number: true,
        message: true,
        date: false,
        payment: false,
        upload: {
          uploadCollections: ['media', 'documents'],
        },
      },
      redirectRelationships: ['pages'],
      defaultToEmail: 'test@example.com',
      beforeEmail: (emailsToSend, beforeChangeParams) => {
        return emailsToSend.map((email) => ({
          ...email,
          html: email.html,
        }))
      },
      formOverrides: {
        slug: 'contact-forms',
        access: {
          read: ({ req: { user } }) => !!user,
          update: () => false,
        },
        fields: ({ defaultFields }) => {
          return [...defaultFields, { name: 'custom', type: 'text' }]
        },
      },
      formSubmissionOverrides: {
        slug: 'leads',
        fields: ({ defaultFields }) => {
          return [...defaultFields, { name: 'custom', type: 'text' }]
        },
      },
      handlePayment: async ({ form, submissionData }) => {
        const paymentField = form.fields?.find(
          (field) => field.blockType === 'payment',
        )
        const price = getPaymentTotal({
          basePrice: paymentField.basePrice,
          priceConditions: paymentField.priceConditions,
          fieldValues: submissionData,
        })
        // Process payment with third-party API
      },
    }),
  ],
})

export default config
```

**Gotchas:**
- **SendGrid Link Branding** requires Domain Authentication; `from` addresses must be `something@your_domain.com`. Dynamic `{{email}}` values cannot be used as the sender (only in the body).
- **Access control:** the form collection is publicly readable by default; the `emails` field is locked to authenticated users. If you have frontend users, override access on both the collection and the `emails` field.
- The **upload field is disabled by default** and requires `uploadCollections`.
- Plugin fields can cause **GraphQL schema type collisions** — fix with `interfaceName` or `graphQL.singularName` overrides.

---

### `@payloadcms/plugin-seo`

**What it does:** Adds a `meta` field group (`title`, `description`, `image`) to enabled collections/globals. Provides a live search-engine preview, character counters, and visual indicators. Meta fields can be auto-generated via custom functions.

**Key options:**

| Option | Purpose |
|--------|---------|
| `collections` | Collection slugs to enable SEO on |
| `globals` | Global slugs to enable SEO on |
| `uploadsCollection` | Upload collection slug for the image field |
| `fields` | Function to modify/add custom fields |
| `tabbedUI` | Append an SEO tab (default `false`) |
| `generateTitle` | Function returning the meta title |
| `generateDescription` | Function returning the meta description |
| `generateImage` | Function returning the meta image |
| `generateURL` | Function for the search-preview URL |
| `interfaceName` | Custom TS/GraphQL interface name |

```typescript
import { buildConfig } from 'payload'
import { seoPlugin } from '@payloadcms/plugin-seo'

const config = buildConfig({
  collections: [
    { slug: 'pages', fields: [] },
    { slug: 'media', upload: { staticDir: /* path */ }, fields: [] },
  ],
  plugins: [
    seoPlugin({
      collections: ['pages'],
      uploadsCollection: 'media',
      generateTitle: ({ doc }) => `Website.com — ${doc.title}`,
      generateDescription: ({ doc }) => doc.excerpt,
    }),
  ],
})

export default config
```

**Gotchas:**
- With `tabbedUI: true`, if your collection has no existing tabs field, a tab named **"Content"** is auto-created. For complex tab structures, import the SEO fields directly instead.
- `generate*` functions receive rich context (permissions, locale, versioning data).
- Directly imported fields don't have access to the plugin config, so equivalent behavior requires passing params manually.

---

### `@payloadcms/plugin-search`

**What it does:** Creates an indexed `search` collection holding lightweight copies of your documents, so you can search quickly without querying full originals. Records are auto-maintained on create/update/delete.

**Key options:**

- `collections` — collection slugs to sync into search.
- `localize` — localize the search collection's title field (default `true` if localization is enabled).
- `defaultPriorities` — map of collection slug → priority number or function (for sorting results).
- `searchOverrides` — customize the generated `search` collection (e.g., add custom fields).
- `beforeSync` — hook to modify data before search records are written.
- `syncDrafts` — include draft docs in search (default `false`).
- `deleteDrafts` — remove a doc from search when it becomes a draft (default `true`).
- `skipSync` — async function returning `true` to skip syncing a given doc (e.g., per locale).
- `reindexBatchSize` — batch size during reindexing (default `50`).

```typescript
import { buildConfig } from 'payload'
import { searchPlugin } from '@payloadcms/plugin-search'

const config = buildConfig({
  collections: [
    { slug: 'pages', fields: [] },
    { slug: 'posts', fields: [] },
  ],
  plugins: [
    searchPlugin({
      collections: ['pages', 'posts'],
      defaultPriorities: {
        pages: 10,
        posts: 20,
      },
    }),
  ],
})

export default config
```

**Gotchas:**
- Search records bypass hooks on the original documents.
- Draft syncing requires the Drafts feature enabled.
- Reindexing existing documents is manual (via the Admin UI).

---

### `@payloadcms/plugin-nested-docs`

**What it does:** Enables document hierarchies by auto-adding a `parent` relationship field and a `breadcrumbs` array. Editing a parent recursively updates descendants; breadcrumbs populate ancestor labels and URLs up the tree.

**Key options:**

- `collections` — collection slugs where nesting is enabled.
- `generateLabel` — `(docs, doc, collection, req) => string`; sets breadcrumb labels.
- `generateURL` — `(docs, doc, collection, req) => string`; sets breadcrumb URLs.
- `parentFieldSlug` — if set, the plugin will NOT auto-create a `parent` field; supply your custom field's `name`.
- `breadcrumbsFieldSlug` — if set, the plugin will NOT auto-create a `breadcrumbs` field; supply your custom field's `name`.

```typescript
import { buildConfig } from 'payload'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'

const config = buildConfig({
  collections: [
    {
      slug: 'pages',
      fields: [
        { name: 'title', type: 'text' },
        { name: 'slug', type: 'text' },
      ],
    },
  ],
  plugins: [
    nestedDocsPlugin({
      collections: ['pages'],
      generateLabel: (_, doc) => String(doc.title),
      generateURL: (docs) =>
        docs.reduce((url, doc) => `${url}/${String(doc.slug)}`, ''),
    }),
  ],
})
```

**Gotchas:**
- When overriding `parentFieldSlug`/`breadcrumbsFieldSlug`, the custom fields must live at the **top level** of the document (not inside groups, arrays, or blocks).
- When customizing the `parent` field's `filterOptions`, make sure a document cannot reference itself as its own parent.
- Overriding a field `name` requires also setting the corresponding slug option.

---

### `@payloadcms/plugin-redirects`

**What it does:** Adds a `redirects` collection for managing URL redirects in the Admin Panel. Stores `from` / `to` mappings; `to` can reference a document. The plugin only stores redirects — your frontend must actually perform them.

**Key options:**

| Option | Type | Purpose |
|--------|------|---------|
| `collections` | `string[]` | Collection slugs whose docs can be redirect targets |
| `overrides` | `object` | Partial config to customize the `redirects` collection |
| `redirectTypes` | `string[]` | Available redirect status codes (e.g. `'301'`, `'302'`) |
| `redirectTypeFieldOverride` | `Field` | Customize the redirect-type field |

```typescript
import { buildConfig } from 'payload'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'

const config = buildConfig({
  collections: [{ slug: 'pages', fields: [] }],
  plugins: [
    redirectsPlugin({
      collections: ['pages'],
      overrides: {
        fields: ({ defaultFields }) => {
          return [...defaultFields, { type: 'text', name: 'customField' }]
        },
      },
      redirectTypes: ['301', '302'],
      redirectTypeFieldOverride: {
        label: 'Redirect Type (Overridden)',
      },
    }),
  ],
})

export default config
```

**Gotcha:** This plugin only manages redirects in the Admin Panel and DB. It does **not** perform the redirect itself — implement that in the frontend (e.g., Next.js middleware or `next.config.js`).

---

### `@payloadcms/plugin-multi-tenant`

**What it does:** Adds multi-tenancy to the Admin Panel. Appends a `tenant` field to designated collections, provides a tenant selector for switching tenants, filters list views and relationship fields by the selected tenant, supports "global" collections (one doc per tenant), and auto-assigns tenants to new docs. You must create a Tenants collection.

**Key options:**

| Option | Type | Default | Purpose |
|--------|------|---------|---------|
| `collections` | object | — | Which collections use multi-tenancy (per-slug config; `{ isGlobal: true }` for global collections) |
| `tenantsSlug` | string | `'tenants'` | Slug of the tenants collection |
| `enabled` | boolean | `true` | Enable/disable the plugin |
| `debug` | boolean | `false` | Make the tenant field visible in the admin UI |
| `cleanupAfterTenantDelete` | boolean | `true` | Delete related docs when a tenant is deleted |
| `basePath` | string | — | Next.js base path |
| `i18n` | object | — | Plugin UI translation strings |
| `tenantField` | object | — | Tenant field overrides |
| `tenantsArrayField` | object | — | Configure the users collection's tenant array field |
| `userHasAccessToAllTenants` | function | — | Whether a user can access all tenants |
| `usersAccessResultOverride` | function | — | Override users collection access control |
| `useBaseFilter` | boolean | `true` | Auto-apply baseFilter |
| `useTenantAccess` | boolean | `true` | Apply multi-tenant access constraints |
| `useTenantsCollectionAccess` | boolean | — | Control tenants collection access |
| `useTenantsListFilter` | boolean | — | Filter tenants by selected tenant |
| `useUsersTenantFilter` | boolean | — | Filter users by selected tenant |
| `useBaseListFilter` | boolean | `true` | **Deprecated** — use `useBaseFilter` |
| `tenantSelectorLabel` | string/object | — | **Deprecated** — use `i18n.translations` |

```typescript
import { buildConfig } from 'payload'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import type { Config } from './payload-types'

const config = buildConfig({
  collections: [
    {
      slug: 'tenants',
      admin: { useAsTitle: 'name' },
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'slug', type: 'text', required: true },
        { name: 'domain', type: 'text', required: true },
      ],
    },
  ],
  plugins: [
    multiTenantPlugin<Config>({
      collections: {
        pages: {},
        navigation: { isGlobal: true },
      },
    }),
  ],
})

export default config
```

Frontend query filtered by tenant:

```typescript
const pagesBySlug = await payload.find({
  collection: 'pages',
  depth: 1,
  draft: false,
  limit: 1000,
  overrideAccess: false,
  where: {
    'tenant.slug': { equals: 'gold' },
  },
})
```

**Gotchas:**
- **Cleanup risk:** by default the plugin deletes related documents when a tenant is deleted. Lock down access control on the tenants collection; disable with `cleanupAfterTenantDelete: false` if needed.
- The fields you put on the Tenants collection are yours to define — the documented `name`/`slug`/`domain` are only suggestions.
- The plugin is generic over your generated `Config` type: `multiTenantPlugin<Config>({ ... })`.

---

### `@payloadcms/plugin-stripe`

**What it does:** Two-way sync between Payload and Stripe. Handle billing in Stripe while keeping your data/content in Payload. Can proxy the Stripe REST API and react to Stripe webhooks.

**Key options:**

| Option | Type | Default | Purpose |
|--------|------|---------|---------|
| `stripeSecretKey` *(required)* | string | — | Stripe secret key |
| `stripeWebhooksEndpointSecret` | string | — | Webhook signing secret (needed for two-way sync) |
| `rest` | boolean | `false` | Enable the `/api/stripe/rest` proxy endpoint |
| `webhooks` | object \| function | — | Handlers for Stripe webhook events |
| `sync` | array | — | Collections to sync with Stripe resources |
| `logs` | boolean | `false` | Console logging for sync events |

```typescript
import { buildConfig } from 'payload'
import { stripePlugin } from '@payloadcms/plugin-stripe'

const config = buildConfig({
  plugins: [
    stripePlugin({
      stripeSecretKey: process.env.STRIPE_SECRET_KEY,
      stripeWebhooksEndpointSecret: process.env.STRIPE_WEBHOOKS_ENDPOINT_SECRET,
      webhooks: {
        'customer.subscription.updated': ({ event, stripe, stripeConfig }) => {
          // handle event
        },
      },
      sync: [
        {
          collection: 'customers',
          stripeResourceType: 'customers',
          stripeResourceTypeSingular: 'customer',
          fields: [{ fieldPath: 'name', stripeProperty: 'name' }],
        },
      ],
    }),
  ],
})

export default config
```

**Gotchas:**
- **Two-way sync requires webhooks** — set up Stripe webhooks and pass `stripeWebhooksEndpointSecret`.
- **Serverless timeout:** Stripe expects a webhook response within ~10–20s before assuming failure and retrying. Long async work can cause duplicate events in serverless; use something like Vercel's `waitUntil()`.
- **Top-level fields only:** sync currently only works with top-level Payload fields (Stripe API limitation).

### `@payloadcms/plugin-import-export`

**What it does:** Gives admin users the ability to export collection data (CSV or JSON) — downloading directly or saving to an upload collection — and import it back. Supports previewing before the operation and uses the Jobs Queue for large exports.

**Key options:**

| Option | Type | Default | Purpose |
|--------|------|---------|---------|
| `collections` | array | — | Which collections get import/export controls (`{ slug, export?, import? }`) |
| `exportLimit` | number | `0` | Global max docs per export (`0` = unlimited) |
| `importLimit` | number | `0` | Global max docs per import (`0` = unlimited) |
| `overrideExportCollection` | function | — | Modify the generated export collection config |
| `overrideImportCollection` | function | — | Modify the generated import collection config |
| `debug` | boolean | `false` | Debug logging |

```typescript
import { buildConfig } from 'payload'
import { importExportPlugin } from '@payloadcms/plugin-import-export'

export default buildConfig({
  collections: [Users, Pages],
  plugins: [
    importExportPlugin({
      collections: [{ slug: 'users' }, { slug: 'pages' }],
    }),
  ],
})
```

**Gotchas:**
- **Jobs Queue required** by default — configure `jobs.autoRun`, or set `disableJobsQueue: true` per collection for synchronous mode.
- **Access-control gap:** users with read access to the upload collection may download data that's normally hidden by access control.
- **Virtual fields** are included in exports but skipped on import (they're computed).

### `@payloadcms/plugin-mcp`

**What it does:** Adds Model Context Protocol (MCP) capabilities so AI models / MCP clients can interact with your content through standardized tools — CRUD per collection, find/update per global, plus custom tools, prompts, and resources.

**Key options:**

| Option | Purpose |
|--------|---------|
| `collections` | Expose collections as MCP tools with granular CRUD permissions |
| `globals` | Expose globals with `find`/`update` operations |
| `mcp.tools` | Custom tools beyond standard CRUD |
| `mcp.prompts` | Structured prompts for task generation |
| `mcp.resources` | Static or dynamic data resources |
| `overrideResponse` | Sanitize/modify responses before models receive them |
| `userCollection` | Which user collection API keys associate with |
| `overrideAuth` | Replace default Bearer-token authentication |

```typescript
mcpPlugin({
  collections: {
    posts: { enabled: true, description: 'Published articles about science and nature' },
  },
  globals: {
    'site-settings': { enabled: { find: true, update: true } },
  },
})
```

**Gotchas:**
- **Two-step access control:** enabling in config ≠ access. You must also create API keys in the admin panel with explicit capability toggles.
- **Bearer token required** on every MCP request, or it's rejected.
- **Virtual fields** are excluded from create/update schemas but appear in `find` responses.
- **Token efficiency:** models get full documents by default — use the `select` param or `overrideResponse` to strip fields and reduce context cost.
- Not to be confused with the **Playwright MCP** configured in this repo's `.mcp.json` — that's a Claude Code tooling MCP, this is a *Payload* MCP server exposing your content.

### `@payloadcms/plugin-sentry`

**What it does:** Integrates Sentry error tracking and performance monitoring — captures errors, monitors performance, traces DB queries, and adds stack traces + contextual breadcrumbs.

**Key options:**

| Option | Type | Purpose |
|--------|------|---------|
| `Sentry` *(required)* | Sentry instance | The initialized Sentry SDK (`@sentry/nextjs`) |
| `enabled` | boolean | Defaults to `true` |
| `context` | function | Add contextual data to Sentry events |
| `captureErrors` | number[] | HTTP status codes to capture beyond the default 500+ |

**Peer dep:** `@sentry/nextjs` — complete the Sentry + Next.js setup first (e.g. via `@sentry/wizard`).

```typescript
import { buildConfig } from 'payload'
import { sentryPlugin } from '@payloadcms/plugin-sentry'
import * as Sentry from '@sentry/nextjs'

export default buildConfig({
  collections: [Pages, Media],
  plugins: [
    sentryPlugin({
      Sentry,
      options: {
        captureErrors: [400, 403],
        context: ({ defaultContext, req }) => ({
          ...defaultContext,
          tags: { locale: req.locale },
        }),
        debug: true,
      },
    }),
  ],
})
```

**Gotchas:**
- **Prerequisite setup required:** the Sentry + Next.js integration must already be in place before adding this plugin.
- **Postgres tracing:** inject the patched `pg` driver into the DB adapter for query performance traces.
- **Error filtering:** default capture threshold is HTTP 500+; widen it via `captureErrors`.
