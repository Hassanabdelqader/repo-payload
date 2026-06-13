> Source:
> - https://payloadcms.com/docs/configuration/collections
> - https://payloadcms.com/docs/configuration/globals

# Payload CMS v3 — Collections & Globals

This reference covers the two primary content schema constructs in Payload CMS v3:
**Collections** (multiple documents of a shared schema) and **Globals** (a single
"singleton" document). Both are defined as TypeScript objects in `payload.config.ts`
(or imported from separate files) and both auto-generate Local, REST, and GraphQL APIs.

```ts
import { buildConfig } from 'payload'
import { Posts } from './collections/Posts'
import { Nav } from './globals/Nav'

export default buildConfig({
  collections: [Posts],
  globals: [Nav],
  // ...
})
```

---

## 1. Collections

A **Collection** groups related documents that share a common field schema (e.g. `posts`,
`users`, `products`). Each collection automatically gets Local/REST/GraphQL CRUD APIs and,
when configured with `auth`, can act as an authentication-enabled collection.

Import the type from `payload`:

```ts
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  fields: [
    {
      name: 'title',
      type: 'text',
    },
  ],
}
```

> Use `CollectionConfig` for the raw config you author. `SanitizedCollectionConfig` is the
> fully-processed shape Payload uses internally after sanitization.

### 1.1 CollectionConfig options

`*` = required.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `slug` * | `string` | — | Unique URL-friendly identifier for the collection. |
| `fields` * | `Field[]` | — | Array defining document structure and functionality. |
| `admin` | `object` | `{}` | Admin Panel behavior customization (see §1.2). |
| `access` | `object` | `{}` | Access control functions for document operations (see §1.3). |
| `auth` | `object \| boolean` | — | Authentication configuration; turns the collection into a user/auth collection (see §1.5). |
| `custom` | `any` | — | Extension point for arbitrary/plugin data. |
| `disableDuplicate` | `boolean` | `false` | Hide the Duplicate button and prevent duplication via API. |
| `disableBulkEdit` | `boolean` | `false` | Disable bulk edit in the admin and the REST API. |
| `defaultSort` | `string \| string[]` | — | Default list sort field(s). Prefix with `-` for descending (e.g. `-createdAt`). |
| `dbName` | `string` | auto-generated from slug | Custom table/collection name in the database. |
| `endpoints` | `object[] \| false` | — | Custom REST API routes. `false` disables REST entirely (see §1.8). |
| `graphQL` | `object \| false` | `true` | GraphQL configuration; `false` disables GraphQL (see §1.9). |
| `hooks` | `object` | — | Lifecycle event handlers (see §1.4). |
| `orderable` | `boolean` | `false` | Enable drag-and-drop reordering via fractional indexing (see §1.7). |
| `labels` | `{ singular, plural }` | auto-generated from slug | Singular/plural display names. |
| `enableQueryPresets` | `boolean` | — | Enable query preset functionality. |
| `lockDocuments` | `boolean \| object` | `true` | Document locking configuration; `false` disables locking. |
| `timestamps` | `boolean` | `true` | Auto-generate `createdAt` / `updatedAt` fields. |
| `trash` | `boolean` | `false` | Enable soft deletes instead of permanent deletion. |
| `typescript` | `{ interface: string }` | auto-generated | TypeScript interface name for generated types. |
| `upload` | `object \| boolean` | — | File upload configuration; turns the collection into an upload collection. |
| `versions` | `boolean \| object` | — | Document versioning / drafts options. |
| `defaultPopulate` | `object` | — | Fields selected when this collection is populated from a relationship in another document. |
| `indexes` | `array` | — | Compound (multi-field) database indexes. |
| `forceSelect` | `object` | — | Fields always selected regardless of the query `select`. |

### 1.2 `admin` options

```ts
admin: {
  group: 'Content' | false,            // Navigation group label, or false to hide the nav link
  hidden: boolean | ((user) => boolean), // Exclude from navigation/routing
  useAsTitle: 'fieldName',             // Field used as the document title in list/edit views
  description: 'Help text',            // Description shown in the list view
  defaultColumns: ['title', 'status'], // Columns visible by default in the list view
  disableCopyToLocale: boolean,        // Hide the "copy to locale" button
  groupBy: 'fieldName',                // (Beta) group the list view by a field
  hideAPIURL: boolean,                 // Hide the API URL meta field
  enableRichTextLink: boolean,         // Default: true
  enableRichTextRelationship: boolean, // Default: true
  folders: boolean,                    // Enable folder support
  listSearchableFields: ['title'],     // Fields targeted by the list search box
  enableListViewSelectAPI: boolean,    // (Experimental) query only the active columns
  pagination: {
    defaultLimit: 10,
    limits: [10, 20, 50],
  },
  baseFilter: { field: { equals: value } }, // Default filter applied to the list view
  formatDocURL: ({ doc, defaultURL, req, collectionSlug, viewType }) => string | null,
  preview: (doc) => string,            // Preview URL generator
  livePreview: boolean,                // Real-time editing
  meta: {},                            // Page metadata overrides
  components: {
    Description: '/path/to/Component',
    afterList: [],
    beforeList: [],
    listMenuItems: [],
    edit: {                            // NOTE: edit-view components nest under admin.components.edit.*
      SaveButton: '/path/to/SaveButton',
      SaveDraftButton: '/path/to/SaveDraftButton',
      PublishButton: '/path/to/PublishButton',
      UnpublishButton: '/path/to/UnpublishButton',
      Status: '/path/to/Status',
      PreviewButton: '/path/to/PreviewButton',
      Upload: '/path/to/Upload',
      beforeDocumentControls: [],
      editMenuItems: [],
    },
  },
}
```

Key admin options:

| Option | Type | Notes |
|--------|------|-------|
| `useAsTitle` | `string` | Field shown as the document title. With a relationship/join field it shows only the ID — create a virtual field to surface a nested value. |
| `defaultColumns` | `string[]` | Columns shown by default in the list view. |
| `group` | `string \| false` | Nav group label; `false` hides the link from the nav. |
| `hidden` | `boolean \| (user) => boolean` | Excludes the collection from nav and routing. |
| `listSearchableFields` | `string[]` | Fields the list search box queries; index these explicitly for performance. |
| `description` | `string` | Shown in the list view. |
| `pagination` | `{ defaultLimit, limits }` | List pagination defaults. |
| `hideAPIURL` | `boolean` | Hides the API URL meta field in the editor. |
| `enableListViewSelectAPI` | `boolean` | Experimental; queries only active columns. May break hooks needing the full doc — use `forceSelect`. |

### 1.3 `access` control

The `access` object holds functions controlling who may perform each operation. Functions
receive `{ req, id, data }` (varies by operation) and return a `boolean` or a query
constraint object (which scopes which documents the operation applies to).

```ts
access: {
  create: ({ req }) => Boolean(req.user),
  read: ({ req }) => {
    if (req.user?.role === 'admin') return true
    // Non-admins only read published docs:
    return { status: { equals: 'published' } }
  },
  update: ({ req }) => req.user?.role === 'admin',
  delete: ({ req }) => req.user?.role === 'admin',
  // Auth collections also support: admin, unlock, readVersions
}
```

### 1.4 `hooks`

Lifecycle handlers for collection operations:

```ts
hooks: {
  beforeOperation: [],
  beforeValidate: [],
  beforeChange: [],
  afterChange: [],
  beforeRead: [],
  afterRead: [],
  beforeDelete: [],
  afterDelete: [],
  afterOperation: [],
  // Auth-only hooks:
  beforeLogin: [],
  afterLogin: [],
  afterLogout: [],
  afterRefresh: [],
  afterMe: [],
  afterForgotPassword: [],
  refresh: [],
  me: [],
}
```

### 1.5 `auth`

Setting `auth` turns the collection into an authentication collection (login, JWT,
password reset, etc.). Can be `true` for defaults or an object for tuning:

```ts
auth: {
  tokenExpiration: 7200,          // seconds
  verify: true,                   // require email verification
  maxLoginAttempts: 5,
  lockTime: 600 * 1000,           // ms
  useAPIKey: true,
  depth: 0,
  cookies: {
    secure: true,
    sameSite: 'Lax',
    domain: undefined,
  },
}
```

### 1.6 `upload`

Setting `upload` turns the collection into an upload (file) collection:

```ts
upload: {
  staticDir: 'media',
  mimeTypes: ['image/*'],
  imageSizes: [
    { name: 'thumbnail', width: 400, height: 300, position: 'centre' },
    { name: 'card', width: 768, height: 1024 },
  ],
  adminThumbnail: 'thumbnail',
  focalPoint: true,
  crop: true,
}
```

### 1.7 Orderable collections

When `orderable: true`, Payload uses **fractional indexing** for efficient drag-and-drop
reordering (also applies to join fields). Helper functions are exported from `payload/shared`:

```ts
import { generateKeyBetween, generateNKeysBetween } from 'payload/shared'

// Generate key between two existing keys
const newKey = generateKeyBetween('a0', 'a1')

// Generate key at start (before 'a0')
const startKey = generateKeyBetween(null, 'a0')

// Generate key at end (after 'a1')
const endKey = generateKeyBetween('a1', null)

// Generate multiple keys
const keys = generateNKeysBetween('a0', 'a1', 5)
```

### 1.8 `endpoints` (custom REST routes)

```ts
endpoints: [
  {
    path: '/publish/:id',
    method: 'post',
    handler: async (req) => {
      // ...custom logic
      return Response.json({ ok: true })
    },
  },
]
// Set endpoints: false to disable the auto-generated REST API for this collection.
```

### 1.9 `graphQL`

```ts
graphQL: false | {
  singularName: 'Post',      // Override singular GraphQL type name
  pluralName: 'Posts',       // Override plural GraphQL type name
  disableQueries: boolean,   // Disable all GraphQL queries
  disableMutations: boolean, // Disable all GraphQL mutations
}
```

### 1.10 `versions`

```ts
versions: {
  drafts: {
    autosave: { interval: 2000 },
    schedulePublish: true,
  },
  maxPerDoc: 100,
}
// Or simply: versions: true
```

### 1.11 `indexes` (compound indexes)

Use for multi-field query/sort optimization and uniqueness constraints:

```ts
indexes: [
  {
    fields: ['category', 'slug'],
    unique: true,
  },
]
```

---

## 2. How collections generate APIs

Every collection automatically exposes **three API layers** for CRUD:

- **Local API** — server-side, programmatic, direct DB access (no HTTP). Fastest; use in
  hooks, server components, scripts.
- **REST API** — HTTP endpoints under `/api/{slug}` (e.g. `GET /api/posts`,
  `GET /api/posts/:id`, `POST /api/posts`, `PATCH /api/posts/:id`, `DELETE /api/posts/:id`).
- **GraphQL API** — queries and mutations generated from `singularName`/`pluralName`.

```ts
// Local API examples
const posts = await payload.find({ collection: 'posts', where: { status: { equals: 'published' } } })
const post  = await payload.findByID({ collection: 'posts', id })
const created = await payload.create({ collection: 'posts', data: { title: 'Hi' } })
const updated = await payload.update({ collection: 'posts', id, data: { title: 'Edit' } })
await payload.delete({ collection: 'posts', id })
```

Disable layers with `endpoints: false` (REST) or `graphQL: false` (GraphQL).

---

## 3. Globals

A **Global** represents a single-document singleton — e.g. site-wide navigation, a banner,
footer, or settings object. There is exactly one document per global. Globals also
auto-generate Local/REST/GraphQL APIs.

```ts
import type { GlobalConfig } from 'payload'

export const Nav: GlobalConfig = {
  slug: 'nav',
  fields: [
    {
      name: 'items',
      type: 'array',
      fields: [{ name: 'label', type: 'text' }],
    },
  ],
}
```

> Use `GlobalConfig` for raw config; `SanitizedGlobalConfig` is the post-sanitization
> internal shape.

### 3.1 GlobalConfig options

`*` = required.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `slug` * | `string` | — | Unique URL-friendly identifier for the global. |
| `fields` * | `Field[]` | — | Array defining data structure and functionality. |
| `access` | `AccessControl` | — | Functions controlling who can perform what actions. |
| `admin` | `object` | — | Admin Panel configuration (see §3.2). |
| `custom` | `object` | — | Extension point for custom/plugin data. |
| `dbName` | `string` | auto-generated from slug | Custom table/collection name in the DB. |
| `description` | `string \| ReactComponent` | — | Text/component shown below the global header. |
| `endpoints` | `CustomRoute[] \| false` | — | Custom REST API routes; `false` disables REST. |
| `graphQL` | `boolean \| object` | `true` | GraphQL configuration (see §3.3). |
| `hooks` | `object` | — | Lifecycle event handlers. |
| `label` | `string \| i18n object` | auto-generated from slug | Admin Panel display name. |
| `lockDocuments` | `boolean \| object` | `true` | Document locking configuration. |
| `versions` | `boolean \| object` | — | Versioning/drafts configuration. |
| `forceSelect` | `string[]` | — | Fields always selected regardless of query `select`. |
| `typescript` | `{ interface: string }` | auto-generated | Generated TypeScript interface name. |

> Note: globals have **no** `auth`, `upload`, `timestamps`, `trash`, `defaultSort`,
> `orderable`, `labels` (plural/singular), `defaultColumns`, `useAsTitle`, or
> `listSearchableFields` — these are collection-only concepts (a global has a single doc and
> no list view).

### 3.2 Global `admin` options

```ts
admin: {
  group: 'string | i18n object | false', // Nav group, or false to hide from nav
  hidden: 'boolean | function(user)',     // Exclude from navigation and routing
  components: {},                          // Custom React components
  preview: 'function',                     // Preview URL generator
  livePreview: 'object',                   // Real-time editing
  hideAPIURL: 'boolean',                   // Hide the API URL meta field in the editor
  meta: 'object',                          // Page metadata overrides
}
```

| Option | Type | Description |
|--------|------|-------------|
| `group` | `string \| i18n \| false` | Groups nav links; `false` hides from nav. |
| `hidden` | `boolean \| function` | Excludes from nav and routing. |
| `components` | `object` | Custom React components for UI elements. |
| `preview` | `function` | Generates preview URLs for the front end. |
| `livePreview` | `object` | Real-time editing with visual feedback. |
| `hideAPIURL` | `boolean` | Hides the "API URL" meta field in the editor. |
| `meta` | `object` | Page metadata overrides. |

#### Global edit-view custom components

Unlike collections (which nest under `admin.components.edit.*`), globals nest edit-view
elements under `admin.components.elements.*`:

```ts
admin: {
  components: {
    elements: {
      Status: '/path/to/CustomStatus',
      SaveButton: '/path/to/CustomSaveButton',
      PublishButton: '/path/to/CustomPublishButton',
      SaveDraftButton: '/path/to/CustomSaveDraftButton',
      UnpublishButton: '/path/to/CustomUnpublishButton',
      PreviewButton: '/path/to/CustomPreviewButton',
      Description: '/path/to/CustomDescription',
      beforeDocumentControls: '/path/to/CustomComponent',
    },
    views: {},
  },
}
```

Element constraints:
- `SaveButton` — requires drafts disabled.
- `SaveDraftButton` — requires drafts enabled, autosave disabled.
- `PublishButton` / `UnpublishButton` — require drafts enabled.
- `PreviewButton` — requires preview enabled.
- `Status` — requires drafts enabled.

### 3.3 Global `graphQL`

```ts
graphQL: false | {
  name: 'string',            // Override the GraphQL schema name
  disableQueries: 'boolean', // Disable all GraphQL queries
  disableMutations: 'boolean', // Disable all GraphQL mutations
}
```

### 3.4 How globals generate APIs

Globals auto-generate the same three layers (operating on the single document):

```ts
// Local API
const nav = await payload.findGlobal({ slug: 'nav' })
const updated = await payload.updateGlobal({ slug: 'nav', data: { items: [] } })
```

- **REST API** — `GET /api/globals/{slug}`, `POST /api/globals/{slug}` (update).
- **GraphQL API** — a query and mutation named after the global (overridable via `graphQL.name`).

---

## 4. Collection vs Global — when to use which

| Aspect | Collection | Global |
|--------|------------|--------|
| Number of documents | Many | Exactly one (singleton) |
| Has a list view | Yes | No |
| Auth / Upload support | Yes (`auth`, `upload`) | No |
| Timestamps / soft-delete | Yes (`timestamps`, `trash`) | No |
| Sorting / ordering / pagination | Yes | N/A |
| Local API verbs | `find`, `findByID`, `create`, `update`, `delete` | `findGlobal`, `updateGlobal` |
| Typical use cases | Posts, products, users, media | Site nav, header/footer, banners, global settings |

Rules of thumb:
- **Use a Global** when you need exactly one document (nav, footer, site-wide settings).
  If you find yourself building a "singleton collection" that should only ever hold one
  row, use a Global instead.
- **Use a Collection** when you have repeated/multiple documents sharing a schema.
- **If multiple Globals would share an identical structure**, prefer a Collection over many
  near-duplicate Globals.

---

## 5. Complete example collection

```ts
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: {
    singular: 'Post',
    plural: 'Posts',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'updatedAt'],
    group: 'Content',
    listSearchableFields: ['title', 'slug'],
    description: 'Blog posts and articles.',
    pagination: {
      defaultLimit: 10,
      limits: [10, 20, 50],
    },
    formatDocURL: ({ doc, defaultURL, req }) => {
      if (doc.status === 'private') {
        return null
      }
      return defaultURL
    },
  },
  defaultSort: '-createdAt',
  timestamps: true,
  trash: true,
  versions: {
    drafts: {
      autosave: { interval: 2000 },
    },
    maxPerDoc: 50,
  },
  access: {
    read: ({ req }) => {
      if (req.user) return true
      return { status: { equals: 'published' } }
    },
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  indexes: [
    {
      fields: ['slug'],
      unique: true,
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data.title && !data.slug) {
          data.slug = data.title.toLowerCase().replace(/\s+/g, '-')
        }
        return data
      },
    ],
  },
  endpoints: [
    {
      path: '/featured',
      method: 'get',
      handler: async (req) => {
        const result = await req.payload.find({
          collection: 'posts',
          where: { featured: { equals: true } },
        })
        return Response.json(result)
      },
    },
  ],
  graphQL: {
    singularName: 'Post',
    pluralName: 'Posts',
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', index: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Private', value: 'private' },
      ],
    },
    { name: 'featured', type: 'checkbox', defaultValue: false },
    { name: 'content', type: 'richText' },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
    },
  ],
}
```

---

## 6. Gotchas & notes

**Collections**
1. **Singletons → use a Global.** If a collection will only ever hold one document, use a Global instead.
2. **`useAsTitle` with relationships/joins** shows only the ID — create a virtual field to surface a specific nested value.
3. **Search performance:** explicitly index all `listSearchableFields`.
4. **`enableListViewSelectAPI`** is experimental and queries only active columns; it may break hooks that rely on a full document — use `forceSelect` to guarantee needed fields populate.
5. **Edit-view components** must nest under `admin.components.edit.*`, not directly under `admin.components.*`.
6. **`orderable`** fractional indexing also applies to join fields.
7. **`defaultPopulate`** controls which fields are selected when this collection is populated from another document's relationship.
8. **Compound indexes (`indexes`)** optimize multi-field queries/sorts and can enforce uniqueness.
9. **Soft deletes:** prefer `trash: true` over permanent deletion when you need recoverability.

**Globals**
1. **Define Globals in separate files** and import them into the main config (best practice).
2. **Organize nav** with `admin.group`; set `admin.group: false` to hide from nav.
3. **Document locking** is enabled by default — disable with `lockDocuments: false`.
4. **Drafts/versions:** set `versions: true` (or an object) for a draft/publish workflow.
5. **Edit-view components** for globals nest under `admin.components.elements.*` (vs `admin.components.edit.*` for collections).
6. **Many near-identical Globals?** Use a Collection instead.
