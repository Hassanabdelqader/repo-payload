> Source: https://payloadcms.com/docs/access-control/overview, https://payloadcms.com/docs/access-control/collections, https://payloadcms.com/docs/access-control/globals, https://payloadcms.com/docs/access-control/fields (Payload CMS v3 docs, fetched 2026-06-13)

# Payload CMS v3 — Access Control

Access Control determines what a user can and cannot do with Documents, and also controls visibility within the Admin Panel. It is scoped per operation (`create`, `read`, `update`, `delete`, plus auth/version specific operations) and runs **before** any change is committed.

There are three layers:

1. **Collection** Access Control — restricts documents in a collection.
2. **Global** Access Control — restricts global documents.
3. **Field** Access Control — restricts individual fields within a document.

---

## 1. The Access Function

### Signature & Arguments

Every access control function receives a single object argument:

```typescript
type AccessArgs = {
  req: PayloadRequest    // Request object: req.user, req.locale, req.payload, etc.
  id?: string | number   // Document ID (present in findByID / update / delete)
  data?: Record<string, unknown>        // Incoming document data
  siblingData?: Record<string, unknown> // Adjacent field data (field-level)
  blockData?: Record<string, unknown>   // Block-level data
  doc?: Record<string, unknown>          // Existing document
}
```

Key properties on `req`:

- `req.user` — the authenticated user, or `undefined`/`null` if unauthenticated.
- `req.locale` — the current request locale.
- `req.payload` — the Payload instance (use for queries inside access functions).

### Return Values — what `true` / `false` / Query mean

An access function may return:

| Return value | Meaning |
|---|---|
| `true` | **Grant access** — allow the operation for all matching documents. |
| `false` | **Deny access** — block the operation entirely. |
| **Query constraint** (a `Where` object) | **Conditionally restrict** — only documents matching the query are accessible. Used like a filter. |

A Query constraint example (only published docs are readable):

```typescript
const access = () => {
  return {
    status: { equals: 'published' },
  }
}
```

> Field Access Control is the exception: it returns **boolean only** and does **not** support query constraints (see Field section below).

### Default behavior (secure by default)

If you do not define an access function, Payload's default is:

> Return `true` if a user is found and `false` if it is `undefined` or `null`.

So all data is guarded by authentication out of the box.

### Locale-aware example

```javascript
const access = ({ req }) => {
  if (req.locale === 'en') {
    return true
  }
  return false
}
```

### Gotchas

1. **Local API bypasses access control by default.** To enforce access from the Local API, pass `overrideAccess: false` on the operation.
2. **The "Access Operation".** When the Admin Panel checks permissions (e.g. at login, to build the UI), `id`, `data`, `siblingData`, `blockData`, and `doc` are all `undefined`. **Always guard against undefined** before using them.
3. **Query/`where` constraints are ignored during the Access Operation.** When those arguments are undefined the system assumes no access — so logic that depends on `data`/`id` should handle the undefined case explicitly.

---

## 2. Collection Access Control

Configured via the `access` property in the Collection Config:

```typescript
import type { CollectionConfig } from 'payload'

export const CollectionWithAccessControl: CollectionConfig = {
  // ...
  access: {
    create: () => {/* ... */},
    read: () => {/* ... */},
    update: () => {/* ... */},
    delete: () => {/* ... */},
    // auth-enabled collections only:
    admin: () => {/* ... */},
    unlock: () => {/* ... */},
    // version-enabled collections only:
    readVersions: () => {/* ... */},
  },
}
```

### `create`

Controls document creation. **Returns boolean only.**

Arguments: `req`, `data` (data passed to create).

```typescript
access: {
  create: ({ req: { user }, data }) => {
    return Boolean(user)
  },
}
```

### `read`

Controls `find` and `findByID`. **Returns boolean or Query constraint.**

Arguments: `req`, `id` (only present for `findByID`).

```typescript
export const canReadPage: Access<Page> = ({ req: { user } }) => {
  if (user) return true
  // unauthenticated users can only read public pages
  return {
    isPublic: {
      equals: true,
    },
  }
}
```

### `update`

Controls document updates. **Returns boolean or Query constraint.**

Arguments: `req`, `id` (doc being updated), `data` (update data).

```typescript
export const canUpdateUser: Access<User> = ({ req: { user }, id }) => {
  if (user.roles && user.roles.some((role) => role === 'admin')) {
    return true
  }
  // non-admins may only update their own user document
  return user.id === id
}
```

### `delete`

Controls document deletion. **Returns boolean or Query constraint.**

Arguments: `req` (includes `req.payload`), `id`, `data`. For Trash-enabled collections, inspect `data.deletedAt` to differentiate a soft delete (move to trash) from a permanent delete.

Async example — only allow deleting a customer if they have no contracts:

```typescript
export const canDeleteCustomer: Access<Customer> = async ({ req, id }) => {
  if (!id) return true
  const result = await req.payload.find({
    collection: 'contracts',
    limit: 0,
    depth: 0,
    where: {
      customer: { equals: id },
    },
  })
  return result.totalDocs === 0
}
```

### `admin` (auth-enabled collections only)

Determines whether the currently logged-in user can access the Admin Panel UI. **Returns boolean.** Arguments: `req`.

```typescript
access: {
  admin: ({ req: { user } }) => {
    return Boolean(user?.roles?.includes('admin'))
  },
}
```

### `unlock` (auth-enabled collections only)

Controls which users may unlock other users who were locked out by exceeding `maxLoginAttempts`. **Returns boolean.** Arguments: `req`.

### `readVersions` (version-enabled collections only)

Controls access to a document's version history. **Returns boolean or Query constraint.**

> Note: Query constraints here apply to the `versions` collection, **not** the original collection.

### Role-based access pattern (full example)

```typescript
import type { CollectionConfig } from 'payload'

const isAdmin = ({ req: { user } }) =>
  Boolean(user?.roles?.includes('admin'))

const isAdminOrSelf = ({ req: { user }, id }) => {
  if (!user) return false
  if (user.roles?.includes('admin')) return true
  return { id: { equals: user.id } } // restrict to own record
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  access: {
    create: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
    admin: isAdmin,
    unlock: isAdmin,
  },
  fields: [
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      saveToJWT: true,
      options: ['admin', 'editor', 'user'],
    },
  ],
}
```

---

## 3. Global Access Control

Configured via the `access` property in the Global Config:

```typescript
import type { GlobalConfig } from 'payload'

export const GlobalWithAccessControl: GlobalConfig = {
  // ...
  access: {
    read: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user }, data }) => Boolean(user),
    readVersions: ({ req: { user } }) => Boolean(user), // version-enabled globals only
  },
}
```

### `read`

Controls the `findOne` global operation. **Returns boolean or Query constraint.** Argument: `req`.

```typescript
read: ({ req: { user } }) => {
  return Boolean(user)
}
```

### `update`

Controls the `update` global operation. **Returns boolean or Query constraint.** Arguments: `req`, `data` (data passed to update the global).

```typescript
update: ({ req: { user }, data }) => {
  return Boolean(user)
}
```

### `readVersions` (version-enabled globals only)

Determines whether the logged-in user can access the global's version history.

```typescript
readVersions: ({ req: { user } }) => {
  return Boolean(user)
}
```

> Note: As with collections, query constraints on `readVersions` apply to the `versions` collection, not the original global.

---

## 4. Field Access Control

Configured via the `access` property on a **Field** Config. Operates at three levels: `create`, `read`, `update`.

> **Key limitation:** Field Access Control returns **boolean only**. It does **not** support query constraints.

```typescript
const field = {
  name: 'someField',
  type: 'text',
  access: {
    create: ({ req: { user } }) => Boolean(user),
    read:   ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
  },
}
```

### `create`

Controls whether a field value may be set during document creation. **Returns boolean** — `false` discards any passed value.

Arguments: `req`, `data` (full creation payload), `siblingData` (adjacent field data).

### `read`

Controls whether a field value is readable. **Returns boolean** — `false` omits the property entirely from the response.

Arguments: `req`, `id`, `doc` (full document), `siblingData`.

### `update`

Controls whether a field value may be modified. **Returns boolean** — `false` silently excludes the field from the operation.

Arguments: `req`, `id`, `data` (full update payload), `siblingData`, `doc` (pre-update document state).

### Gotcha — update denial is silent

When update access is denied, the operation **does not throw an error**. The field is simply omitted from the update operation and its value remains unchanged. Do not rely on an error being raised when a field-level update is blocked.

### Role-based field example

```typescript
{
  name: 'roles',
  type: 'select',
  hasMany: true,
  options: ['admin', 'editor', 'user'],
  access: {
    // only admins may set or change roles; everyone can read them
    create: ({ req: { user } }) => Boolean(user?.roles?.includes('admin')),
    update: ({ req: { user } }) => Boolean(user?.roles?.includes('admin')),
    read:   () => true,
  },
}
```

---

## Quick Reference

| Layer | Operations | Returns | Notes |
|---|---|---|---|
| Collection | `create` | boolean | |
| Collection | `read`, `update`, `delete` | boolean \| Query | `delete` data has `deletedAt` for Trash |
| Collection | `admin`, `unlock` | boolean | auth-enabled only |
| Collection | `readVersions` | boolean \| Query | versions collection; version-enabled only |
| Global | `read`, `update` | boolean \| Query | |
| Global | `readVersions` | boolean \| Query | version-enabled only |
| Field | `create`, `read`, `update` | **boolean only** | update denial is silent |

**Remember:** Local API bypasses access unless `overrideAccess: false`. Always guard against `undefined` `id`/`data`/`doc` (Access Operation). Default access = "user exists".
