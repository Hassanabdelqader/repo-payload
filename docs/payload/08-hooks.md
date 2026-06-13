> Source: https://payloadcms.com/docs/hooks/overview, https://payloadcms.com/docs/hooks/collections, https://payloadcms.com/docs/hooks/globals, https://payloadcms.com/docs/hooks/fields, https://payloadcms.com/docs/hooks/context (Payload CMS v3, fetched 2026-06-13)

# Payload CMS v3 — Hooks Reference

Hooks let you execute custom logic during the lifecycle of operations. There are **four categories**:

1. **Root / Config hooks** — application-level, not tied to a specific Collection, Global, or Field.
2. **Collection hooks** — tied to a specific Collection.
3. **Global hooks** — tied to a specific Global.
4. **Field hooks** — applied to individual fields.

---

## Core Concepts

### Server-only
> "Hooks are only triggered on the server and are automatically excluded from the client-side bundle."

This keeps sensitive business logic out of the browser. Each hook config property is an **array** of functions, so multiple hooks of the same type run in series.

### Awaited (blocking) vs. non-blocking
- **Awaited / blocking:** a hook that returns a Promise causes Payload to wait for it before continuing. Multiple awaited hooks of the same type run **in series**.
- **Non-blocking:** a hook that returns nothing executes without blocking the request (useful for fire-and-forget side effects).

```typescript
// Awaited / blocking
const beforeChange = async ({ data }) => {
  const enriched = await fetchProfile(data.userId) // Payload waits here
  return { ...data, profile: enriched }
}

// Non-blocking
const afterChange = ({ doc }) => {
  void pingAnalyticsService(doc.id) // fire-and-forget
  // No return → Payload does not wait
}
```

### Throwing errors
Use the `APIError` class for custom messages and status codes. Throwing aborts the operation (transactional DBs roll back).

```typescript
import { APIError, type CollectionBeforeChangeHook } from 'payload'

const beforeChangeHook: CollectionBeforeChangeHook = async ({ data }) => {
  // ...
  if (rateLimitExceeded) {
    throw new APIError('You have sent too many requests', 429)
  }
  return data
}
```

### Performance gotchas
- Avoid expensive logic in frequently-run hooks like `beforeRead` / `afterRead`. Prefer `beforeChange` / `afterChange` for expensive work.
- Use the **hook context** to avoid repeating operations (e.g. an external fetch) across multiple hooks in the same request.
- Offload long-running tasks to the **jobs queue** to avoid blocking the request.

---

## 1. Root / Config Hooks

Defined at the top level of the Payload config under `hooks`.

### `afterError`
Executes whenever an error occurs anywhere in the Payload application. Use it for logging to third-party services (Sentry, DataDog), alerting, or transforming the error response.

| Argument        | Description                                                              |
| --------------- | ------------------------------------------------------------------------ |
| `error`         | The error that occurred.                                                 |
| `context`       | Custom context passed between hooks.                                     |
| `graphqlResult` | The GraphQL result object (GraphQL contexts only).                       |
| `req`           | The `PayloadRequest` (authenticated user + Local API).                   |
| `collection`    | The Collection context (`undefined` for non-collection endpoints).       |
| `result`        | The formatted error result object (REST contexts only).                  |

**Returns:** optionally a modified error result / status code.

```typescript
import { APIError, type CollectionBeforeChangeHook } from 'payload'

const beforeChangeHook: CollectionBeforeChangeHook = async ({ data }) => {
  if (rateLimitExceeded) {
    throw new APIError('You have sent too many requests', 429)
  }
  return data
}
```

---

## 2. Collection Hooks

Configured via the `hooks` property in a `CollectionConfig`. Each is an array of functions.

### Execution order

1. `beforeOperation`
2. `beforeValidate`
3. `beforeChange`
4. `afterChange`
5. `beforeRead` / `afterRead` (read operations)
6. `beforeDelete` / `afterDelete` (delete operations)
7. `afterOperation`
8. `afterError` (if an error occurs)
9. Auth hooks (`beforeLogin`, `afterLogin`, etc.)

> Validation order on writes: client-side validation → `beforeValidate` → server-side validation → `beforeChange`.

### Argument matrix

| Hook                  | Arguments available                                              | Returns                  |
| --------------------- | ---------------------------------------------------------------- | ------------------------ |
| `beforeOperation`     | `args`, `collection`, `context`, `operation`, `req`              | modified `args`          |
| `beforeValidate`      | `collection`, `context`, `data`, `operation`, `originalDoc`, `req` | modified `data`        |
| `beforeChange`        | `collection`, `context`, `data`, `operation`, `originalDoc`, `req` | modified `data`        |
| `afterChange`         | `collection`, `context`, `data`, `doc`, `operation`, `previousDoc`, `req` | modified `doc`  |
| `beforeRead`          | `collection`, `context`, `doc`, `query`, `req`                   | modified `doc`           |
| `afterRead`           | `collection`, `context`, `doc`, `query`, `req`                   | modified `doc`           |
| `beforeDelete`        | `collection`, `context`, `id`, `req`                             | discarded                |
| `afterDelete`         | `collection`, `context`, `doc`, `id`, `req`                      | discarded                |
| `afterOperation`      | `args`, `collection`, `operation`, `req`, `result`               | modified `result`        |
| `afterError`          | `collection`, `context`, `error`, `graphqlResult`, `req`, `result` | modified error result  |
| `beforeLogin`         | `collection`, `context`, `req`, `user`                           | modified `user`          |
| `afterLogin`          | `collection`, `context`, `req`, `token`, `user`                  | modified `user`          |
| `afterLogout`         | `collection`, `context`, `req`                                   | discarded                |
| `afterMe`             | `collection`, `context`, `req`, `response`                       | modified `response`      |
| `afterRefresh`        | `collection`, `context`, `exp`, `req`, `token`                   | discarded                |
| `afterForgotPassword` | `args`, `collection`, `context`                                  | discarded                |
| `refresh`             | `args`, `user`                                                   | custom result (replaces default) |
| `me`                  | `args`, `user`                                                   | custom result (replaces default) |

### Hook details + examples

#### `beforeOperation`
Modify the arguments an operation accepts, or run side-effects before the operation begins.

```typescript
import type { CollectionBeforeOperationHook } from 'payload'

const beforeOperationHook: CollectionBeforeOperationHook = async ({
  args,
  operation,
  req,
}) => {
  return args
}
```

#### `beforeValidate`
Add or format data before server-side validation, on `create` / `update`. `data` is `Partial<T>` (only changed fields). `originalDoc` is `undefined` on create; on update it is the full pre-change document.

> **Gotcha:** `data` only represents the delta you're saving. Read `originalDoc.id` during updates.

```typescript
import type { CollectionBeforeValidateHook } from 'payload'
import type { Post } from '@/payload-types'

const beforeValidateHook: CollectionBeforeValidateHook<Post> = async ({
  data,
}) => {
  return data
}
```

#### `beforeChange`
Runs on `create` / `update` after validation but before DB write. Data should still be treated as unvalidated user input for side effects.

```typescript
import type { CollectionBeforeChangeHook } from 'payload'

export const requireTitleOnUpdate: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
}) => {
  const id = operation === 'update' ? originalDoc.id : undefined

  if (operation === 'update' && 'title' in (data ?? {}) && !data.title) {
    throw new Error(`Document ${id} must have a title`)
  }

  return data
}
```

#### `afterChange`
Runs after a document is created or updated. Useful for stats recalculation, CRM syncing, cache invalidation.

```typescript
import type { CollectionAfterChangeHook } from 'payload'
import type { Post } from '@/payload-types'

const afterChangeHook: CollectionAfterChangeHook<Post> = async ({
  doc,
  previousDoc,
}) => {
  return doc
}
```

#### `beforeRead`
Runs before `find` / `findByID` output transformation. Receives **all locales and hidden fields** (before they are flattened/stripped).

```typescript
import type { CollectionBeforeReadHook } from 'payload'
import type { Post } from '@/payload-types'

const beforeReadHook: CollectionBeforeReadHook<Post> = async ({
  doc,
}) => {
  return doc
}
```

#### `afterRead`
Final step before documents are returned. Flattens locales, hides protected fields, removes inaccessible fields.

```typescript
import type { CollectionAfterReadHook } from 'payload'
import type { Post } from '@/payload-types'

const afterReadHook: CollectionAfterReadHook<Post> = async ({
  doc,
}) => {
  return doc
}
```

#### `beforeDelete`
Runs before delete. Returned values are discarded.

```typescript
import type { CollectionBeforeDeleteHook } from 'payload'

const beforeDeleteHook: CollectionBeforeDeleteHook = async ({
  req,
  id,
}) => {...}
```

#### `afterDelete`
Runs immediately after records are removed. Returned values are discarded.

```typescript
import type { CollectionAfterDeleteHook } from 'payload'

const afterDeleteHook: CollectionAfterDeleteHook = async ({
  req,
  id,
  doc,
}) => {...}
```

#### `afterOperation`
Modify operation results or run side-effects after an operation completes.

```typescript
import type { CollectionAfterOperationHook } from 'payload'

const afterOperationHook: CollectionAfterOperationHook = async ({ result }) => {
  return result
}
```

#### `afterError`
Collection-scoped error hook (same purpose as the root one, scoped to this collection).

```typescript
import type { CollectionAfterErrorHook } from 'payload'

const afterErrorHook: CollectionAfterErrorHook = async ({
  req,
  id,
  doc,
}) => {...}
```

### Auth hooks (auth-enabled collections only)

#### `beforeLogin`
Runs after credentials are verified but before the token is generated. Can modify the user or deny login.

```typescript
import type { CollectionBeforeLoginHook } from 'payload'

const beforeLoginHook: CollectionBeforeLoginHook = async ({ user }) => {
  return user
}
```

#### `afterLogin`
Runs after a successful login. Receives `token`. Can modify the returned user.

```typescript
import type { CollectionAfterLoginHook } from 'payload'

const afterLoginHook: CollectionAfterLoginHook = async ({
  user,
  token,
}) => {...}
```

#### `afterLogout`
Runs after logout. Returned values discarded.

```typescript
import type { CollectionAfterLogoutHook } from 'payload'

const afterLogoutHook: CollectionAfterLogoutHook = async ({
  req,
}) => {...}
```

#### `afterMe`
Runs after a `me` operation. Can modify the response.

```typescript
import type { CollectionAfterMeHook } from 'payload'

const afterMeHook: CollectionAfterMeHook = async ({
  req,
  response,
}) => {...}
```

#### `afterRefresh`
Runs after a token refresh. Receives `exp` and `token`. Returned values discarded.

```typescript
import type { CollectionAfterRefreshHook } from 'payload'

const afterRefreshHook: CollectionAfterRefreshHook = async ({
  token,
}) => {...}
```

#### `afterForgotPassword`
Runs after a successful password reset request. Returned values discarded.

```typescript
import type { CollectionAfterForgotPasswordHook } from 'payload'

const afterForgotPasswordHook: CollectionAfterForgotPasswordHook = async ({
  args,
  context,
  collection,
}) => {...}
```

#### `refresh`
Optionally **replaces** the default refresh operation with custom logic.

```typescript
import type { CollectionRefreshHook } from 'payload'

const myRefreshHook: CollectionRefreshHook = async ({
  args,
  user,
}) => {...}
```

#### `me`
Optionally **replaces** the default `me` operation with custom logic.

```typescript
import type { CollectionMeHook } from 'payload'

const meHook: CollectionMeHook = async ({
  args,
  user,
}) => {...}
```

### Collection hook type imports

```typescript
import type {
  CollectionBeforeOperationHook,
  CollectionBeforeValidateHook,
  CollectionBeforeChangeHook,
  CollectionAfterChangeHook,
  CollectionAfterReadHook,
  CollectionBeforeReadHook,
  CollectionBeforeDeleteHook,
  CollectionAfterDeleteHook,
  CollectionBeforeLoginHook,
  CollectionAfterLoginHook,
  CollectionAfterLogoutHook,
  CollectionAfterRefreshHook,
  CollectionAfterMeHook,
  CollectionAfterForgotPasswordHook,
  CollectionRefreshHook,
  CollectionMeHook,
} from 'payload'
```

### Collection gotchas
1. **ID on create:** document `id` is unavailable in `data` during create; use `originalDoc.id` on update, or `afterChange` for post-create access.
2. **Partial data on update:** `data` is the delta only; use `originalDoc` for unchanged fields.
3. **Validation order:** client validation → `beforeValidate` → server validation.
4. **`beforeChange` timing:** runs with unvalidated data — manually validate before using it for side-effects.
5. **`beforeRead` vs `afterRead`:** use `beforeRead` to access all locales/hidden fields before transformation.
6. **Auth hooks** are only available on auth-enabled collections.

---

## 3. Global Hooks

Configured via the `hooks` property in a Global Config.

### Execution order
1. `beforeOperation`
2. `beforeValidate`
3. `beforeChange`
4. `afterChange`
5. `beforeRead`
6. `afterRead`

### Argument matrix

| Hook              | Arguments available                                              | Returns          |
| ----------------- | ---------------------------------------------------------------- | ---------------- |
| `beforeOperation` | `args`, `global`, `operation`, `context`, `req`                  | modified `args`  |
| `beforeValidate`  | `global`, `data`, `originalDoc`, `context`, `req`                | modified `data`  |
| `beforeChange`    | `global`, `data`, `originalDoc`, `context`, `req`                | modified `data`  |
| `afterChange`     | `global`, `doc`, `previousDoc`, `data`, `context`, `req`         | the `doc`        |
| `beforeRead`      | `global`, `doc`, `context`, `req`                                | —                |
| `afterRead`       | `global`, `doc`, `findMany`, `query`, `context`, `req`           | the `doc`        |

> `operation` values seen by Global `beforeOperation`: `countVersions`, `read`, `restoreVersion`, `update`.

### Hook details + examples

#### `beforeOperation`
> "modify the arguments that operations accept or execute side-effects that run before an operation begins"

```typescript
import type { GlobalBeforeOperationHook } from 'payload'

const beforeOperationHook: GlobalBeforeOperationHook = async ({
  args,
  operation,
  req,
}) => {
  return args
}
```

#### `beforeValidate`
> "add or format data before the incoming data is validated server-side"

`data` is `Partial<YourGlobal>`; `originalDoc` is the full pre-change document.

```typescript
import type { GlobalBeforeValidateHook } from 'payload'
import type { SiteSettings } from '@/payload-types'

const beforeValidateHook: GlobalBeforeValidateHook<SiteSettings> = async ({
  data,
  req,
  originalDoc,
}) => {
  return data
}
```

#### `beforeChange`
> "modify the shape of data to be saved" (after validation passes)

```typescript
import type { GlobalBeforeChangeHook } from 'payload'
import type { SiteSettings } from '@/payload-types'

const beforeChangeHook: GlobalBeforeChangeHook<SiteSettings> = async ({
  data,
  req,
  originalDoc,
}) => {
  return data
}
```

#### `afterChange`
> "purge caches of your applications, sync site data to CRMs, and more"

```typescript
import type { GlobalAfterChangeHook } from 'payload'
import type { SiteSettings } from '@/payload-types'

const afterChangeHook: GlobalAfterChangeHook<SiteSettings> = async ({
  doc,
  previousDoc,
  req,
}) => {
  return doc
}
```

#### `beforeRead`
> "Runs before `findOne` global operation is transformed for output by `afterRead`"

Executes before hidden fields are removed and before localized fields are flattened — you receive all locales and hidden fields.

```typescript
import type { GlobalBeforeReadHook } from 'payload'

const beforeReadHook: GlobalBeforeReadHook = async ({
  doc,
  req,
}) => {...}
```

#### `afterRead`
> "Runs as the last step before a global is returned"

```typescript
import type { GlobalAfterReadHook } from 'payload'
import type { SiteSettings } from '@/payload-types'

const afterReadHook: GlobalAfterReadHook<SiteSettings> = async ({
  doc,
  req,
  findMany,
}) => {
  return doc
}
```

### Global gotchas
- **Validation order:** client validation → `beforeValidate` → server validation.
- **Partial data:** on updates `data` is partial and may omit `id` and unchanged fields; use `originalDoc` for full context. On creates, the document `id` is unavailable.
- `beforeRead` provides all locales and hidden fields; `afterRead` processes/strips these.
- All global hooks accept sync or async functions.

---

## 4. Field Hooks

Configured via the `hooks` property on an individual field. Each is an array of functions. Field hooks fire within the corresponding document-level lifecycle phase.

### Hook names
`beforeValidate`, `beforeChange`, `afterChange`, `afterRead`, plus `beforeDuplicate`.

### Argument matrix

| Hook              | Notable arguments                                                                                                                                       | Returns         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `beforeValidate`  | `value`, `data`, `siblingData`, `siblingFields`, `siblingDocWithLocales`, `field`, `collection`, `global`, `operation`, `path`, `schemaPath`, `overrideAccess`, `findMany`, `req`, `context` | modified `value` |
| `beforeChange`    | all of the above **plus** `previousValue`, `previousDoc`, `previousSiblingDoc`                                                                           | modified `value` |
| `afterChange`     | `value`, `previousValue`, `previousDoc`, `originalDoc`, `siblingData`, `field`, `operation`, `req`, `context`, `path`, `schemaPath`                       | modified `value` |
| `afterRead`       | `value`, `data`, `siblingData`, `originalDoc`, `field`, `findMany`, `req`, `context`, `path`, `schemaPath`                                                | modified `value` |
| `beforeDuplicate` | standard field hook arguments (runs per-locale before `beforeValidate`/`beforeChange`)                                                                   | modified `value` |

Common field-hook argument meanings:
- `value` — the field's value.
- `data` — incoming data for the create/update.
- `siblingData` — adjacent field data (the immediate object containing this field).
- `siblingFields` — sibling field configurations.
- `siblingDocWithLocales` — sibling data with all locales.
- `originalDoc` — the resulting/whole document (after changes in `afterChange`/`afterRead`).
- `previousValue` / `previousDoc` / `previousSiblingDoc` — pre-change state (write hooks).
- `field` — the field's configuration object.
- `collection` / `global` — context (`null` for the one that doesn't apply).
- `operation` — `'create'` or `'update'`.
- `path` / `schemaPath` — the field's path in the schema.
- `overrideAccess` — boolean, access-control override.
- `findMany` — boolean, whether finding one or many.
- `req` — the web request object.
- `context` — custom context shared between hooks.

### Hook details + examples

#### `beforeValidate`
> "Runs during the `create` and `update` operations. This hook allows you to add or format data before the incoming data is validated server-side."

Order: client-side validation → `beforeValidate` (server) → server validation.

```typescript
import type { Field } from 'payload'

const usernameField: Field = {
  name: 'username',
  type: 'text',
  hooks: {
    beforeValidate: [
      ({ value }) => {
        // Trim whitespace and convert to lowercase
        return value.trim().toLowerCase()
      },
    ],
  },
}
```

#### `beforeChange`
> "Immediately before validation, beforeChange hooks will run during create and update operations. At this stage, the data should be treated as unvalidated user input."

Adds `previousValue`, `previousDoc`, `previousSiblingDoc`.

> **Gotcha:** "There is no guarantee that required fields exist or that fields are in the correct format. As such, using this data for side effects requires manual validation."

```typescript
import type { Field } from 'payload'

const emailField: Field = {
  name: 'email',
  type: 'email',
  hooks: {
    beforeChange: [
      ({ value, operation }) => {
        if (operation === 'create') {
          // Perform additional validation or transformation
        }
        return value
      },
    ],
  },
}
```

#### `afterChange`
> "executed after a field's value has been changed and saved in the database. This hook is useful for post-processing or triggering side effects based on the new value of the field."

```typescript
import type { Field } from 'payload'

const membershipStatusField: Field = {
  name: 'membershipStatus',
  type: 'select',
  options: [
    { label: 'Standard', value: 'standard' },
    { label: 'Premium', value: 'premium' },
    { label: 'VIP', value: 'vip' },
  ],
  hooks: {
    afterChange: [
      ({ value, previousValue, req }) => {
        if (value !== previousValue) {
          // Log or perform an action when status changes
          console.log(
            `User ID ${req.user.id} changed from ${previousValue} to ${value}.`,
          )
        }
      },
    ],
  },
}
```

#### `afterRead`
> "invoked after a field value is read from the database. This is ideal for formatting or transforming the field data for output."

```typescript
import type { Field } from 'payload'

const dateField: Field = {
  name: 'createdAt',
  type: 'date',
  hooks: {
    afterRead: [
      ({ value }) => {
        // Format date for display
        return new Date(value).toLocaleDateString()
      },
    ],
  },
}
```

#### `beforeDuplicate`
> "called on each locale (when using localization), when duplicating a document. It may be used when documents having the exact same properties may cause issue."

Runs before `beforeValidate` and `beforeChange`. Default behavior: for `unique` + `required` text fields, Payload appends `'- Copy'` to the original value.

```typescript
import type { Field } from 'payload'

const numberField: Field = {
  name: 'number',
  type: 'number',
  hooks: {
    // increment existing value by 1
    beforeDuplicate: [
      ({ value }) => {
        return (value ?? 0) + 1
      },
    ],
  },
}
```

### Field hook TypeScript type
`FieldHook` is generic: `FieldHook<DocumentType, ValueType, SiblingDataType>`.

```typescript
import type { FieldHook } from 'payload'

// Field hook type is a generic that takes three arguments:
// 1: The document type
// 2: The value type
// 3: The sibling data type

type ExampleFieldHook = FieldHook<ExampleDocumentType, string, SiblingDataType>

const exampleFieldHook: ExampleFieldHook = (args) => {
  const {
    value, // Typed as `string` as shown above
    data, // Typed as a Partial of your ExampleDocumentType
    siblingData, // Typed as a Partial of SiblingDataType
    originalDoc, // Typed as ExampleDocumentType
    operation,
    req,
  } = args

  // Do something here...

  return value // should return a string as typed above, undefined, or null
}
```

Real-world example:

```typescript
import type { FieldHook } from 'payload'
import type { Post } from '@/payload-types'

// Hook for a text field in a Post collection
type PostTitleHook = FieldHook<Post, string, Post>

const slugifyTitle: PostTitleHook = ({
  value,
  data,
  siblingData,
  originalDoc,
}) => {
  // value is typed as string | undefined
  // data is typed as Partial<Post>
  // siblingData is typed as Partial<Post>
  // originalDoc is typed as Post | undefined

  // Generate slug from title if not provided
  if (!siblingData.slug && value) {
    const slug = value
      .toLowerCase()
      .replace(/[^\w\s\-]/g, '')
      .replace(/\s+/g, '-')

    return slug
  }

  return value
}

// Hook for a relationship field
type PostAuthorHook = FieldHook<Post, string | number, Post>

const setDefaultAuthor: PostAuthorHook = ({ value, req }) => {
  // value is typed as string | number | undefined
  // Set current user as author if not provided
  if (!value && req.user) {
    return req.user.id
  }

  return value
}
```

### Field hook gotchas
1. **GraphQL type safety:** "Due to GraphQL's typed nature, changing the type of data that you return from a field will produce errors in the GraphQL API." Return the same type the field expects.
2. **`beforeChange` data is unvalidated** user input — manually validate before using it for side effects.
3. Use the `operation` argument to branch logic between `'create'` and `'update'`.

---

## 5. The `context` Object

The `context` object lets you share data across hooks throughout a single request's lifecycle. It is accessed via `req.context` and persists across all hooks in that request.

### Use cases
1. **Inter-hook data sharing** — fetch data once (e.g. external API) and reuse it across hooks without redundant fetches.
2. **Preventing infinite loops** — control flow when hooks trigger updates on their own documents.
3. **Local API integration** — pass supplementary data into `payload.create()` without adding extraneous fields.
4. **Cross-layer communication** — share data between hooks and middleware or custom endpoints.

### Setting and reading
Assign to `context` in an earlier hook, read it in a later one:

```typescript
// In beforeChange hook
context.customerData = await fetchCustomerData(data.customerID)

// In afterChange hook
if (context.customerData.contacted === false) {
  createTodo('Call Customer', context.customerData)
}
```

### Preventing infinite loops
When an `afterChange` hook calls `req.payload.update()` on the same collection, it triggers `afterChange` again. Pass a flag via `context`:

```typescript
await req.payload.update({
  collection: contextHooksSlug,
  id: doc.id,
  data: { /* ... */ },
  context: {
    triggerAfterChange: false,
  },
})
```

Then short-circuit at the top of the hook:

```typescript
if (context.triggerAfterChange === false) {
  return
}
```

### TypeScript typing
The default context interface is `{ [key: string]: unknown }`. Override it with module augmentation for project-wide strict typing:

```typescript
declare module 'payload' {
  export interface RequestContext {
    myObject?: string
    // ...
  }
}
```
