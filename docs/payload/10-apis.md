> Source: https://payloadcms.com/docs/local-api/overview, https://payloadcms.com/docs/local-api/outside-nextjs, https://payloadcms.com/docs/local-api/server-functions, https://payloadcms.com/docs/local-api/access-control, https://payloadcms.com/docs/rest-api/overview, https://payloadcms.com/docs/graphql/overview, https://payloadcms.com/docs/graphql/extending — Payload CMS v3 (@payloadcms/*, Next.js-native). Fetched 2026-06-13.

# Payload v3 APIs: Local API, REST, GraphQL

Payload exposes the **same operations** through three interfaces: the **Local API** (direct, in-process Node — no HTTP), the **REST API** (auto-generated HTTP routes), and the **GraphQL API** (auto-generated schema). The Local API is the fastest (no network hop) and is the foundation of the others.

---

## 1. Local API

### Accessing Payload

```typescript
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })
```

- `@payload-config` is the path alias to your `payload.config.ts` (configured in tsconfig). You may also import the config object directly.
- In Next.js dev, `getPayload` automatically supports **Hot Module Replacement (HMR)**; HMR is disabled in production.
- "The Local API gives you the ability to execute the same operations that are available through REST and GraphQL within Node, directly on your server."

#### Via function arguments (hooks / config functions)

Inside hooks, access points, and other config functions, `payload` is available on `req`:

```typescript
const afterChangeHook: CollectionAfterChangeHook = async ({
  req: { payload },
}) => {
  const posts = await payload.find({ collection: 'posts' })
}
```

Prefer this `req.payload` access inside hooks so the **same request/transaction context** is threaded through.

### TypeScript inference

Local API calls automatically infer your generated types:

```typescript
const post = await payload.create({
  collection: 'posts',
  data: { title: 'my title', description: 'my description' },
})
// `post` is typed as Post
```

---

### Common arguments (most operations accept these)

| Argument | Type | Default | Description |
|----------|------|---------|-------------|
| `collection` | string | — | Collection slug (collection ops) |
| `slug` | string | — | Global slug (global ops) |
| `id` | string \| number | — | Document ID (byID ops) |
| `data` | object | — | Document data for create/update |
| `where` | Where | — | Query filter (find / update-many / delete-many / count) |
| `overrideAccess` | boolean | **`true`** | Skip access control. **Defaults to `true` in the Local API** (bypasses security). Set `false` to enforce. |
| `user` | object | — | Authenticated user document used for access checks (only meaningful when `overrideAccess: false`) |
| `depth` | number | config `defaultDepth` (2) | Auto-population depth for relationship/upload fields |
| `locale` | string | — | Locale for returned document(s) |
| `fallbackLocale` | string \| string[] \| false | — | Fallback locale(s); `false` disables fallback |
| `select` | object | — | Choose which fields to return (perf) |
| `populate` | object | — | Control which fields are returned from populated/related docs |
| `draft` | boolean | false | Return draft versions (drafts enabled) |
| `req` | PayloadRequest | — | Pass through a request object → enables shared **transactions** + hook context |
| `disableErrors` | boolean | false | Return `null`/empty instead of throwing (e.g. `findByID`) |
| `showHiddenFields` | boolean | false | Include fields marked `hidden: true` |
| `pagination` | boolean | true | Enable/disable pagination metadata (find) |
| `limit` | number | 10 | Docs per page |
| `page` | number | 1 | Page number (1-indexed) |
| `sort` | string \| string[] | — | Sort field(s); prefix `-` for descending |
| `context` | object | — | Arbitrary data forwarded to hooks via `req.context` |
| `overrideLock` | boolean | false | When `false`, document locks are **ignored**; relevant on update/delete |
| `disableTransaction` | boolean | false | Skip DB transaction for this op |

> **Gotcha — `overrideAccess` default is `true`.** Local API skips access control unless you explicitly pass `overrideAccess: false` (and usually a `user`). See §1.4.

---

### 1.1 Collection operations

#### `create`

```typescript
const post = await payload.create({
  collection: 'posts', // required
  data: {
    title: 'sure',
    description: 'maybe',
  },
  locale: 'en',
  fallbackLocale: false,
  user: dummyUserDoc,
  overrideAccess: true,
  showHiddenFields: false,
  disableVerificationEmail: true, // auth collections: skip verification email
  filePath: path.resolve(__dirname, './path-to-image.jpg'), // upload collections
  file: uploadedFile, // File object — takes precedence over filePath
  duplicateFromID: 'document-id-to-duplicate',
})
```

Upload-specific: `filePath` (absolute path) or `file` (File object, wins over `filePath`). `duplicateFromID` clones an existing doc. `disableVerificationEmail` for auth docs.

#### `find`

```typescript
const result = await payload.find({
  collection: 'posts', // required
  depth: 2,
  page: 1,
  limit: 10,
  pagination: false,
  where: {},
  sort: '-title',
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
})
```

Returns a `PaginatedDocs` (see `11-queries.md`). Also supports `select`, `populate`, `req`.

#### `findByID`

```typescript
const result = await payload.findByID({
  collection: 'posts', // required
  id: '507f1f77bcf86cd799439011', // required
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
  disableErrors: false, // true → returns null instead of throwing if not found / no access
})
```

#### `count`

```typescript
const result = await payload.count({
  collection: 'posts', // required
  locale: 'en',
  where: {},
  user: dummyUser,
  overrideAccess: false,
})
// → { totalDocs: number }
```

#### `findDistinct`

```typescript
const result = await payload.findDistinct({
  collection: 'posts', // required
  field: 'title',
  sort: 'title',
  where: {},
  locale: 'en',
  user: dummyUser,
  overrideAccess: false,
})
// → { values: string[], field: string, totalDocs: number, perPage: number }
```

#### `update` (by ID)

```typescript
const result = await payload.update({
  collection: 'posts', // required
  id: '507f1f77bcf86cd799439011', // required
  data: { title: 'sure', description: 'maybe' },
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  overrideLock: false, // false = ignore locks; true = enforce locks
  showHiddenFields: true,
  filePath: path.resolve(__dirname, './path-to-image.jpg'),
  overwriteExistingFiles: true, // replace existing upload vs. generate new filename
})
```

#### `update` (many — by `where`)

```typescript
const result = await payload.update({
  collection: 'posts', // required
  where: { fieldName: { equals: 'value' } }, // required (no id)
  data: { title: 'sure', description: 'maybe' },
  depth: 0,
  overrideAccess: false,
  overrideLock: false,
})
// → { docs: Doc[], errors: { message: string, id }[] }
```

> Update-many returns `{ docs, errors }` — it does **not** throw on per-doc failures; inspect `errors`.

#### `delete` (by ID)

```typescript
const result = await payload.delete({
  collection: 'posts', // required
  id: '507f1f77bcf86cd799439011', // required
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  overrideLock: false,
  showHiddenFields: true,
})
```

#### `delete` (many — by `where`)

```typescript
const result = await payload.delete({
  collection: 'posts', // required
  where: { fieldName: { equals: 'value' } }, // required
  depth: 0,
  overrideAccess: false,
})
// → { docs: Doc[], errors: [...] }
```

> `update` and `delete` are **overloaded**: pass `id` → single doc; pass `where` → bulk (`{ docs, errors }`).

---

### 1.2 Global operations

#### `findGlobal`

```typescript
const result = await payload.findGlobal({
  slug: 'header', // required
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
})
```

#### `updateGlobal`

```typescript
const result = await payload.updateGlobal({
  slug: 'header', // required
  data: {
    nav: [{ url: 'https://google.com' }, { url: 'https://payloadcms.com' }],
  },
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  overrideLock: false,
  showHiddenFields: true,
})
```

Both also accept `select`, `populate`, `req`.

---

### 1.3 Authentication operations

#### `auth` — resolve user from headers

```typescript
import { headers as nextHeaders } from 'next/headers'

const headers = await nextHeaders()
const result = await payload.auth({ headers, canSetHeaders: false })
// → { permissions, user, responseHeaders }
```

#### `login`

```typescript
const result = await payload.login({
  collection: 'users', // required
  data: { email: 'dev@payloadcms.com', password: 'rip' },
  req,
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  overrideAccess: false,
  showHiddenFields: true,
})
// → { token, user, exp }
```

#### `forgotPassword`

```typescript
const token = await payload.forgotPassword({
  collection: 'users', // required
  data: { email: 'dev@payloadcms.com' },
  req,
})
// → reset token string
```

#### `resetPassword`

```typescript
const result = await payload.resetPassword({
  collection: 'users', // required
  data: { password: req.body.password, token: 'afh3o2jf2p3f...' },
  req,
})
// → { token, user }
```

#### `unlock`

```typescript
const result = await payload.unlock({
  collection: 'users', // required
  data: { email: 'dev@payloadcms.com' },
  req,
  overrideAccess: true,
})
// → boolean
```

#### `verifyEmail`

```typescript
const result = await payload.verifyEmail({
  collection: 'users', // required
  token: 'afh3o2jf2p3f...', // verification token from user doc
})
// → boolean
```

---

### 1.4 Respecting access control (overrideAccess)

The Local API **bypasses access control by default** (`overrideAccess: true`). This is convenient for server scripts and admin tasks but is a security footgun if you forward user input straight through.

To **enforce** access control, set `overrideAccess: false` and supply the authenticated `user`:

```typescript
const authedCreate = await payload.create({
  collection: 'users',
  overrideAccess: false, // enforce access control
  user, // authenticated user → permission checks run against this user
  data: { email: 'test@test.com', password: 'test' },
})
```

To obtain `user`, resolve it from request headers via `payload.auth({ headers })` (see §1.3), then pass it through. Gotchas:

- Without `overrideAccess: false` **and** a valid `user`, security is bypassed entirely.
- Setting `overrideAccess: false` with **no** valid user typically causes the operation to fail (treated as unauthenticated).

---

### 1.5 Using Payload outside Next.js

Payload runs independently of Next.js — standalone scripts, separate backends, SvelteKit/Remix/Nuxt frontends.

- **ESM is mandatory.** "Payload and all of its official packages are fully ESM." Use ESM syntax or dynamically import the config. CommonJS will not work.

```typescript
import { getPayload } from 'payload'
import config from '@payload-config'

const seed = async () => {
  const payload = await getPayload({ config })

  const user = await payload.create({
    collection: 'users',
    data: { email: 'dev@payloadcms.com', password: 'some-password' },
  })

  const page = await payload.create({
    collection: 'pages',
    data: { title: 'My Homepage' },
  })
}

await seed()
```

Run with the bundled CLI runner:

```bash
payload run src/seed.ts
```

`payload run` (1) loads env vars matching Next.js conventions (so **no `dotenv` needed**) and (2) initializes `tsx` for direct TS execution.

**Troubleshooting runtimes:**

```bash
payload run src/seed.ts --use-swc        # faster; needs @swc-node/register; may break some imports
bunx --bun payload run src/seed.ts --disable-transpile   # Bun; disables Payload transpilation; unofficial
```

**Gotchas:**
- Avoid `dotenv` — "Next.js loads environment variables differently." Let `payload run` handle env.
- ESM only.
- SWC mode needs `@swc-node/register`.
- Alternative runtimes (Bun) are unsupported.

---

### 1.6 Server Functions (Next.js `'use server'`)

Server functions run only on the server and let client components invoke backend logic securely without exposing the full API.

```typescript
// server/actions.ts
'use server'

import { getPayload } from 'payload'
import config from '@payload-config'

export async function createPost(data) {
  const payload = await getPayload({ config })
  try {
    return await payload.create({ collection: 'posts', data })
  } catch (error) {
    console.error('Error creating post:', error)
    return { error: 'Failed to create post' }
  }
}
```

```typescript
// client component
'use client'

import { createPost } from '../server/actions'

export const PostForm = () => (
  <button onClick={async () => { await createPost({ title: 'Sample Post' }) }}>
    Create Post
  </button>
)
```

**Authentication inside a server function:**

```typescript
'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'

export const authenticateUser = async () => {
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })
  if (user) return { hello: user.email }
}
```

**Built-in auth server functions** (handle cookies automatically):

```typescript
import { login, logout, refresh } from '@payloadcms/next/auth'
import config from '@payload-config'

export async function loginAction({ email, password }) {
  return await login({ collection: 'users', config, email, password })
}
export async function logoutAction() {
  return await logout({ allSessions: true, config })
}
export async function refreshAction() {
  return await refresh({ config })
}
```

**Authorization pattern:**

```typescript
import { UnauthorizedError } from 'payload'

export async function deletePost(postId, user) {
  if (!user || user.role !== 'admin') throw new UnauthorizedError()
  const payload = await getPayload({ config })
  return await payload.delete({ collection: 'posts', id: postId })
}
```

**Gotchas:**
- The config cannot be imported in client components — always wrap Local API calls in a server function.
- Server functions are callable only from client components (`'use client'`).
- `getPayload()` works in server functions and React Server Components.
- Headers must come from `next/headers` for auth context.
- Wrap calls in try/catch; log on server; return structured errors, never raw errors or sensitive data.

---

## 2. REST API

Auto-generated, mounted under `/api`. Collection slugs must be **kebab-case**.

### 2.1 Collection routes

| Operation | Method | Path |
|-----------|--------|------|
| Find | GET | `/api/{collection-slug}` |
| Find By ID | GET | `/api/{collection-slug}/{id}` |
| Count | GET | `/api/{collection-slug}/count` |
| Create | POST | `/api/{collection-slug}` |
| Update (many) | PATCH | `/api/{collection-slug}` |
| Update By ID | PATCH | `/api/{collection-slug}/{id}` |
| Delete (many) | DELETE | `/api/{collection-slug}` |
| Delete By ID | DELETE | `/api/{collection-slug}/{id}` |

### 2.2 Auth routes (auth-enabled collections)

| Operation | Method | Path |
|-----------|--------|------|
| Login | POST | `/api/{user-collection}/login` |
| Logout | POST | `/api/{user-collection}/logout` |
| Unlock | POST | `/api/{user-collection}/unlock` |
| Refresh Token | POST | `/api/{user-collection}/refresh-token` |
| Verify User | POST | `/api/{user-collection}/verify/{token}` |
| Current User | GET | `/api/{user-collection}/me` |
| Forgot Password | POST | `/api/{user-collection}/forgot-password` |
| Reset Password | POST | `/api/{user-collection}/reset-password` |

### 2.3 Global routes

| Operation | Method | Path |
|-----------|--------|------|
| Get Global | GET | `/api/globals/{global-slug}` |
| Update Global | POST | `/api/globals/{global-slug}` |

### 2.4 Preferences routes

| Operation | Method | Path |
|-----------|--------|------|
| Get Preference | GET | `/api/payload-preferences/{key}` |
| Create Preference | POST | `/api/payload-preferences/{key}` |
| Delete Preference | DELETE | `/api/payload-preferences/{key}` |

### 2.5 Query parameters

- `depth` — populate relationships and uploads
- `locale` — return docs in a specific locale
- `fallback-locale` — fallback locale if no value exists
- `select` — which fields to include
- `populate` — which fields to include from populated docs
- `limit` — max docs returned
- `page` — page number (with `limit`)
- `sort` — field(s) to sort by (`-` prefix = descending; comma-separated for multiple)
- `where` — advanced filters (`where[field][operator]=value`)
- `joins` — per-join-field custom request, keyed by field name

### 2.6 Examples

```javascript
fetch('https://localhost:3000/api/pages')
  .then((res) => res.json())
  .then((data) => console.log(data))
```

**HTTP method override** (when a GET query string is too long — send as POST):

```javascript
const res = await fetch(`${api}/${collectionSlug}`, {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Accept-Language': i18n.language,
    'Content-Type': 'application/x-www-form-urlencoded',
    'X-Payload-HTTP-Method-Override': 'GET',
  },
  body: qs.stringify({ depth: 1, locale: 'en' }),
})
```

JSON variant (e.g. findByID):

```javascript
const res = await fetch(`${api}/${collectionSlug}/${id}`, {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Accept-Language': i18n.language,
    'Content-Type': 'application/json',
    'X-Payload-HTTP-Method-Override': 'GET',
  },
  body: JSON.stringify({ depth: 1, locale: 'en' }),
})
```

> Serialize complex queries with **`qs-esm`** (`stringify({ where, select, populate }, { addQueryPrefix: true })`). See `11-queries.md`.

### 2.7 Custom endpoints

Add an `endpoints` array on a collection, global, or the root config:

```javascript
export const Orders = {
  slug: 'orders',
  endpoints: [
    {
      path: '/:id/tracking',
      method: 'get',
      handler: async (req) => {
        const tracking = await getTrackingInfo(req.routeParams.id)
        if (!tracking) {
          return Response.json({ error: 'not found' }, { status: 404 })
        }
        return Response.json({ message: `Hello ${req.routeParams.name}` })
      },
    },
  ],
}
```

**Handler `req` object:**
- `req.payload` — Local API instance (`req.payload.find()`, `req.payload.update()`, ...)
- `req.user` — authenticated user (if any)
- `req.routeParams` — params parsed from `path` (e.g. `:id`)
- `req.json()` — read the request body (it is **not** auto-parsed)

**Gotchas:**
1. **Body not auto-parsed** — call `await req.json()`, or use the helper `addDataAndFileToRequest(req)`.
2. **Not authenticated by default** — "Custom endpoints are not authenticated by default. You are responsible for securing your own endpoints." Check `if (!req.user)` → return 403.
3. **Locale not auto-set** — use `addLocalesToRequestFromData(req)` to populate `req.locale` / `req.fallbackLocale`.
4. **CORS** — not handled automatically; use `headersWithCors({ headers: new Headers(), req })`.
5. **`root: true`** — bypasses Payload handlers and the `routes.api` subpath; only valid for top-level config endpoints, not collection/global endpoints.

### 2.8 REST SDK (`@payloadcms/sdk`)

```javascript
import { PayloadSDK } from '@payloadcms/sdk'

const sdk = new PayloadSDK({ baseURL: 'https://example.com/api' })

await sdk.find({ collection: 'posts', where: { _status: { equals: 'published' } }, limit: 10, page: 1, locale: 'en', draft: true })
await sdk.findByID({ id, collection: 'posts', draft: true, locale: 'en' })
await sdk.create({ collection: 'posts', data: { text: 'text' } })
await sdk.create({ collection: 'media', file, data: {} }) // file: Blob | File | URL string
await sdk.count({ collection: 'posts', where: { id: { equals: post.id } } })
await sdk.update({ collection: 'posts', id: post.id, data: { text: 'x' } })       // by id
await sdk.update({ collection: 'posts', where: { id: { equals: post.id } }, data: { text: 'x' } }) // bulk
await sdk.delete({ id: post.id, collection: 'posts' })
await sdk.delete({ where: { id: { equals: post.id } }, collection: 'posts' })
await sdk.findGlobal({ slug: 'global' })
await sdk.updateGlobal({ slug: 'global', data: { text: 'x' } })

// Auth
await sdk.login({ collection: 'users', data: { email: 'dev@payloadcms.com', password: '123456' } })
await sdk.me({ collection: 'users' }, { headers: { Authorization: `JWT ${user.token}` } })
await sdk.refreshToken({ collection: 'users' }, { headers: { Authorization: `JWT ${user.token}` } })
await sdk.forgotPassword({ collection: 'users', data: { email: user.email } })
await sdk.resetPassword({ collection: 'users', data: { password: '1234567', token: resetPasswordToken } })

// Versions
await sdk.findVersions({ collection: 'posts', where: { parent: { equals: post.id } } })
await sdk.findVersionByID({ collection: 'posts', id: version.id })
await sdk.restoreVersion({ collection: 'posts', id })
await sdk.findGlobalVersions({ slug: 'global' })
await sdk.findGlobalVersionByID({ id: version.id, slug: 'global' })
await sdk.restoreGlobalVersion({ slug: 'global', id })

// Custom endpoint
await sdk.request({ method: 'POST', path: '/send-data', json: { id: 1 } })
```

Every operation accepts an optional `RequestInit` as a third arg. Constructor also accepts `baseInit` and a custom `fetch`:

```javascript
const sdk = new PayloadSDK({
  baseURL: 'https://example.com/api',
  baseInit: { credentials: 'include' },
  fetch: async (url, init) => {
    const response = await fetch(url, init)
    return response
  },
})
```

---

## 3. GraphQL API

Single endpoint, default **`/api/graphql`**. Playground at **`/api/graphql-playground`** (dev only).

### 3.1 Auto-generated schema

Type names derive from Collection/Global names. For an auth collection `public-users`:

- **Queries:** `PublicUser` (findByID), `PublicUsers` (find/list), `countPublicUsers` (count), `mePublicUser` (current user)
- **Mutations:** `createPublicUser`, `updatePublicUser`, `deletePublicUser`; auth: `loginPublicUser`, `logoutPublicUser`, `refreshTokenPublicUser`, `forgotPasswordPublicUser`, `resetPasswordPublicUser`, `unlockPublicUser`, `verifyPublicUser`
- **Globals:** query `[GlobalName]`; mutations `update[GlobalName]`, `delete[GlobalName]`
- **Preferences:** query `Preference`; mutations `updatePreference`, `deletePreference` (auth required — only your own prefs)

Everything available via REST/Local works via GraphQL **except file uploads (REST-only)**.

```graphql
query {
  Posts(where: { color: { equals: mint } }, sort: "-createdAt", limit: 10) {
    docs { id color }
    totalDocs
    hasNextPage
  }
}
```

### 3.2 Config `graphQL` options

| Option | Description |
|--------|-------------|
| `queries` | Custom queries (function) |
| `mutations` | Custom mutations (function) |
| `maxComplexity` | Max query complexity threshold |
| `disablePlaygroundInProduction` | Boolean; default `true` |
| `disableIntrospectionInProduction` | Boolean; default `true` |
| `disable` | Boolean; disables GraphQL entirely |
| `validationRules` | Function returning an array of validation rules |
| `schemaOutputFile` | Path for generated schema output |

Per-field complexity (relationships/uploads/joins) to prevent abuse:

```javascript
const fieldWithComplexity = {
  name: 'authors',
  type: 'relationship',
  relationship: 'authors',
  graphQL: { complexity: 100 },
}
```

Generate the SDL schema:

```bash
payload generate:graphQLSchema
```

**Gotchas:** Playground enabled in dev, disabled in production; introspection can be disabled in prod via validation rules; preferences require auth.

### 3.3 Extending the schema (custom queries / mutations / resolvers)

`graphQL.queries` and `graphQL.mutations` are functions receiving `(GraphQL, payload)`:
- `GraphQL` — Payload's own GraphQL dependency. **Use this; do not install your own `graphql`.**
- `payload` — running Payload instance (existing collection types live on `payload.collections[slug].graphQL`).

```typescript
export default buildConfig({
  graphQL: {
    queries: (GraphQL, payload) => {
      return {
        MyCustomQuery: {
          type: new GraphQL.GraphQLObjectType({
            name: 'MyCustomQuery',
            fields: {
              text: { type: GraphQL.GraphQLString },
              someNumberField: { type: GraphQL.GraphQLFloat },
            },
          }),
          args: {
            argNameHere: {
              type: new GraphQL.GraphQLNonNull(GraphQL.GraphQLString),
            },
          },
          resolve: myCustomQueryResolver,
        },
      }
    },
  },
})
```

**Resolver signature** `(obj, args, context, info)`:
- `obj` — previous object (rarely used)
- `args` — the configured query/mutation args
- `context` — contains `req` and `res`; `req` carries `payload` and `user`
- `info` — operation/schema metadata

> **Critical gotcha:** set **`depth: 0`** when returning data directly from the Local API in a resolver, so GraphQL resolves nested values (e.g. relationship data) itself.

**Helpers / types:**

```typescript
import { GraphQLJSON, GraphQLJSONObject } from '@payloadcms/graphql/types'
import { buildPaginatedListType } from '@payloadcms/graphql/types'
import { GraphQL } from '@payloadcms/graphql/types'
```

Paginated list type from an existing collection type:

```typescript
import { buildPaginatedListType } from '@payloadcms/graphql/types'

export const getMyPosts = (GraphQL, payload) => ({
  args: {},
  resolve: Resolver,
  type: buildPaginatedListType(
    'AuthorPosts',
    payload.collections['posts'].graphQL?.type,
  ),
})
```

Available on `payload.collections[slug].graphQL`:

```typescript
graphQL?: {
  type: GraphQLObjectType
  paginatedType: GraphQLObjectType
  JWT: GraphQLObjectType
  versionType: GraphQLObjectType
  whereInputType: GraphQLInputObjectType
  mutationInputType: GraphQLNonNull<any>
  updateMutationInputType: GraphQLNonNull<any>
}
```

**Recommended layout:**

```
src/graphql
├── queries/
│   ├── index.ts
│   └── myCustomQuery/{ index.ts, resolver.ts }
└── mutations/
```

**GraphQL clients:** `graphql-request` (lightweight) or `@apollo/client` (full-featured).
