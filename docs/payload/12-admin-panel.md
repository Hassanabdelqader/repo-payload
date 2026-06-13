> Source: https://payloadcms.com/docs/admin/overview, https://payloadcms.com/docs/admin/preview, https://payloadcms.com/docs/admin/customizing-css, https://payloadcms.com/docs/admin/react-hooks, https://payloadcms.com/docs/admin/metadata, https://payloadcms.com/docs/admin/preferences (Payload CMS v3, Next.js App Router)

# Payload CMS v3 — Admin Panel Reference

The Admin Panel is a fully Next.js-native (App Router) React application. It is configured under the top-level `admin` property of your Payload Config, mounts at `/admin` via a route group `app/(payload)/`, and is built almost entirely of React Server Components (RSC) with opt-in Client Components.

---

## 1. Admin Config Options

All root-level Admin Panel options live under the `admin` key of `buildConfig`:

```typescript
import { buildConfig } from 'payload'

const config = buildConfig({
  admin: {
    // options here
  },
})
```

| Option | Description |
|--------|-------------|
| `avatar` | Account profile picture. Options: `'gravatar'`, `'default'`, or a custom React component. |
| `autoLogin` | Automates sign-in for development and demonstration purposes. |
| `autoRefresh` | Automatically refresh user tokens for users logged into the dashboard. |
| `components` | Component overrides that affect the entirety of the Admin Panel (Root Components — see `13-custom-components.md`). |
| `custom` | Any custom properties to pass to the Admin Panel. |
| `dateFormat` | Date format used for all dates in the Admin Panel. Any valid `date-fns` format pattern. |
| `livePreview` | Enable real-time editing for instant visual feedback of your front-end application (iframe inside the panel). |
| `meta` | Base metadata to use for the Admin Panel (see Metadata section). |
| `routes` | Replace built-in Admin Panel routes with custom routes. |
| `suppressHydrationWarning` | If `true`, suppresses React hydration mismatch warnings during hydration of the root `<html>` tag. Defaults to `false`. |
| `theme` | Restrict the Admin Panel theme to one of your choice. Default is `'all'` (also `'light'`, `'dark'`). |
| `timezones` | Configure timezone settings for the admin panel. |
| `toast` | Customize the handling of toast messages within the Admin Panel. |
| `user` | The `slug` of the Collection allowed to log into the Admin Panel. |

### user (admin auth collection)

```typescript
const config = buildConfig({
  admin: {
    user: 'admins',
  },
})
```

- The Admin Panel can be used by **a single auth-enabled Collection only**.
- By default Payload provides a `User` collection. Override by creating your own auth-enabled collection and pointing `admin.user` at its slug.
- For multiple "types" of users, use one auth collection with role-based access control rather than multiple auth collections.

### theme

Restrict the panel to a single theme. `'all'` (default) lets users switch; `'light'` or `'dark'` locks it.

```typescript
admin: { theme: 'dark' }
```

### dateFormat

```typescript
admin: { dateFormat: 'MMMM do yyyy, h:mm a' } // any date-fns pattern
```

### avatar

```typescript
admin: { avatar: 'gravatar' } // 'gravatar' | 'default' | { Component: '/path/to/Avatar' }
```

### autoLogin (dev/demo only)

Automates sign-in. Intended for development and demos — do not use credentials you care about in production.

### timezones gotcha

Dates in Payload are **always stored in UTC** in the database. Timezone settings affect only how dates are **displayed** to editors.

---

## 2. Routes

### Admin-level routes (inside `/admin`)

```typescript
const config = buildConfig({
  admin: {
    routes: {
      account: '/my-account',
      login: '/login',
      logout: '/logout',
      unauthorized: '/unauthorized',
    },
  },
})
```

| Option | Default | Purpose |
|--------|---------|---------|
| `account` | `/account` | User account page |
| `createFirstUser` | `/create-first-user` | Initial user creation |
| `forgot` | `/forgot` | Password reset request |
| `inactivity` | `/logout-inactivity` | Inactivity redirect |
| `login` | `/login` | Login page |
| `logout` | `/logout` | Logout page |
| `reset` | `/reset` | Password reset completion |
| `unauthorized` | `/unauthorized` | Unauthorized access page |

### Root-level routes (top-level config, not under `admin`)

```typescript
const config = buildConfig({
  routes: {
    admin: '/custom-admin-route',
    api: '/api',
    graphQL: '/graphql',
    graphQLPlayground: '/graphql-playground',
  },
})
```

**Gotcha:** Changing root-level routes also requires changing your Project Structure (folder names) to match the new route.

---

## 3. The `/(payload)/admin` Route Setup (Next.js App Router)

Payload scaffolds this auto-generated file structure inside your Next.js `app/` directory:

```
app/
├─ (payload)/
│  ├─ admin/
│  │  ├─ [[...segments]]/
│  │  │  ├─ page.tsx
│  │  │  └─ not-found.tsx
│  │  └─ importMap.js
│  ├─ api/
│  │  └─ [...slug]/
│  │     └─ route.ts
│  ├─ graphql/
│  │  └─ route.ts
│  ├─ graphql-playground/
│  │  └─ route.ts
│  ├─ custom.scss
│  └─ layout.tsx
```

Notes / gotchas:
- The `(payload)` route group keeps Payload's layout isolated from your front-end app layout.
- `importMap.js` is auto-generated — **never edit it manually**; it is overwritten on next startup or HMR. (See import map in `13-custom-components.md`.)
- `layout.tsx` contains a misleading "DO NOT MODIFY" comment but **is safe to edit** after initial generation.
- `custom.scss` is the global SCSS entry for the panel (see CSS section).

---

## 4. Customizing CSS & SCSS

### Global stylesheet

Payload loads a root-level `app/(payload)/custom.scss` into the Admin Panel root. Inject selectors there to restyle the dashboard:

```scss
.dashboard {
  background-color: red;
}
```

For **Custom Components**, import stylesheets directly into the component file rather than using the global stylesheet.

### CSS layers & specificity

All framework styles are wrapped in `@layer payload-default`, so unlayered custom CSS has the **highest specificity by default**.

To override while respecting Payload's internal specificity, write inside the same layer:

```scss
@layer payload-default {
  // your styles share Payload's specificity ordering
}
```

An alternative `@layer payload` is available if you want styles applied **after** Payload defaults.

### Reusing Payload SCSS variables / utilities

```scss
@import '~@payloadcms/ui/scss';
```

### CSS variables / theme tokens

Payload uses BEM naming with overridable CSS custom properties. Customizable categories:
- **Breakpoints** — responsive thresholds
- **Colors** — base shades (white→black), success/warning/error variants, theme colors
- **Sizing** — horizontal gutter, spacing values
- **Typography** — font sizes
- **Transitions** — animation speeds
- **Elevation colors** — brightness levels relative to background

The full canonical list lives in source: `packages/ui/src/scss` on the `3.x` branch.

### Dark mode

Payload auto-adapts for dark mode by inverting success/warning/error shades and updating theme variables such as `--theme-bg` and `--theme-text`. When overriding colors or elevation tokens, ensure they remain usable in **both** light and dark themes.

---

## 5. Admin React Hooks

All hooks import from `@payloadcms/ui`. **Hooks only work in Client Components** — add the `'use client'` directive. (Custom Components are RSC by default.)

### useField

Manages a field's state and its communication with the parent form. Used inside custom **field** components.

```tsx
const { value, setValue } = useField({ path })
```

Arguments: `path` (string), `validate?` (fn), `disableFormData?` (boolean, exclude from submission), `hasRows?` (boolean, for array/block fields).

Return object:
```tsx
{
  errorMessage?: string
  errorPaths?: string[]
  filterOptions?: FilterOptionsResult
  formInitializing: boolean
  formProcessing: boolean
  formSubmitted: boolean
  initialValue?: T
  path: string
  permissions: FieldPermissions
  readOnly?: boolean
  rows?: Row[]
  schemaPath: string
  setValue: (val: unknown, disableModifyingForm?: boolean) => void
  showError: boolean
  valid?: boolean
  value: T
}
```

### useFormFields

Selector-based access to specific form fields with optimized re-renders (Redux-style selector). Preferred over subscribing to the whole form.

```tsx
const amount = useFormFields(([fields, dispatch]) => fields.amount)
```

### useAllFormFields

Full form state + dispatch. Re-renders on **any** field change.

```tsx
const [fields, dispatchFields] = useAllFormFields()
// type: [fields: Fields, dispatch: React.Dispatch<Action>]
```

Dispatch action types: `ADD_ROW`, `DUPLICATE_ROW`, `MODIFY_CONDITION`, `MOVE_ROW`, `REMOVE`, `REMOVE_ROW`, `REPLACE_STATE`, `UPDATE`.

**Lexical gotcha:** Lexical uses `initialValue` (not `value`) as the re-mount trigger. To update a rich text field programmatically, dispatch with **both**:
```tsx
dispatchFields({
  type: 'UPDATE',
  path: 'myRichTextField',
  value: newValue,
  initialValue: newValue, // required to trigger Lexical re-render
})
```

### useForm

Access form methods/state **without** re-rendering on field changes.

```tsx
{
  fields: Fields            // deprecated — unreliable
  submit: () => void
  dispatchFields: (action) => void
  validateForm: () => void
  createFormData: () => FormData
  disabled: boolean
  getFields: () => Fields
  getField: (path: string) => Field
  getData: () => object
  getSiblingData: (path: string) => object
  getDataByPath: (path: string) => unknown
  setModified: (modified: boolean) => void
  setProcessing: (processing: boolean) => void
  setSubmitted: (submitted: boolean) => void
  formRef: React.RefObject
  reset: () => void
  addFieldRow: (path: string) => void
  removeFieldRow: (path: string, index: number) => void
  replaceFieldRow: (path: string, index: number, value: unknown) => void
}
```

### useDocumentForm

Access the **top-level document form** from a nested child form (e.g. inside Lexical blocks).

```tsx
const { fields: parentDocumentFields } = useDocumentForm()
```

### useCollapsible

Control state/visibility of the parent collapsible.

```tsx
{ isCollapsed: boolean; isVisible: boolean; toggle: () => void; isWithinCollapsible: boolean }
```

### useDocumentInfo

Metadata + methods for the document currently being edited.

```tsx
{
  action: string
  apiURL: string
  collectionSlug?: string
  currentEditor?: User
  docConfig: CollectionConfig | GlobalConfig
  docPermissions: Permissions
  documentIsLocked: boolean
  getDocPermissions: () => Permissions
  getDocPreferences: () => object
  globalSlug?: string
  hasPublishedDoc: boolean
  hasPublishPermission: boolean
  hasSavePermission: boolean
  id?: string
  incrementVersionCount: () => void
  initialData: object
  isEditing: boolean
  isInitializing: boolean
  isLocked: boolean
  lastUpdateTime?: number
  mostRecentVersionIsAutosaved: boolean
  preferencesKey: string
  data: object
  setDocFieldPreferences: (fieldPath: string, preferences: object) => void
  setDocumentTitle: (title: string) => void
  setHasPublishedDoc: (hasPublished: boolean) => void
  title: string
  unlockDocument: () => void
  unpublishedVersionCount: number
  updateDocumentEditor: (editor: User) => void
  updateSavedDocumentData: (data: object) => void
  uploadStatus: 'idle' | 'uploading' | 'failed'
  versionCount: number
}
```

Example:
```tsx
'use client'
import { useDocumentInfo } from '@payloadcms/ui'

const LinkFromCategoryToPosts: React.FC = () => {
  const { id } = useDocumentInfo()
  if (!id) return null
  return (
    <a href={`/admin/collections/posts?where[or][0][and][0][category][in][0]=[${id}]`}>
      View posts
    </a>
  )
}
```

### useListQuery

Subscribe to List View data & query state. (List Views are wrapped in `ListQueryProvider`.)

```tsx
{
  data: Document[]
  defaultLimit: number
  defaultSort: string
  handlePageChange: (page: number) => void
  handlePerPageChange: (perPage: number) => void
  handleSearchChange: (search: string) => void
  handleSortChange: (sort: string) => void
  handleWhereChange: (where: WhereQuery) => void
  modified: boolean
  query: Query
}
```

### useSelection

Manage row selection in List Views.

```tsx
{
  count: number
  getQueryParams: (filters?: object) => string
  selectAll: 'allAvailable' | 'allInPage' | 'none' | 'some'
  selected: Record<string, boolean>
  setSelection: (docId: string) => void
  toggleAll: (selectAll: boolean) => void
  totalDocs: number
}
```

### useLocale

Currently selected locale object.

```tsx
{ code: string; label: string; rtl?: boolean }
```
```tsx
'use client'
import { useLocale } from '@payloadcms/ui'
const Greeting = () => {
  const locale = useLocale()
  const trans = { en: 'Hello', es: 'Hola' }
  return <span>{trans[locale.code]}</span>
}
```

### useAuth

Authenticated user info + auth methods. Generic over your User type.

```tsx
{
  user: User
  logOut: () => void
  refreshCookie: () => void
  setToken: (token: string) => void
  token: string
  refreshPermissions: () => void
  permissions: Permissions
}
```
```tsx
'use client'
import { useAuth } from '@payloadcms/ui'
import type { User } from '../payload-types.ts'
const Greeting = () => {
  const { user } = useAuth<User>()
  return <span>Hi, {user.email}!</span>
}
```

### useConfig

Access the serializable **client** config and entity lookup.

```tsx
const { config } = useConfig()
const { getEntityConfig } = useConfig()
```
```tsx
'use client'
import { useConfig } from '@payloadcms/ui'
const MyComponent = () => {
  const { getEntityConfig } = useConfig()
  const mediaConfig = getEntityConfig({ collectionSlug: 'media' })
  return <span>The media collection has {mediaConfig.fields.length} fields.</span>
}
```

### useEditDepth

Returns a `number` — nesting level within modals/drawers.

```tsx
const editDepth = useEditDepth()
```

### usePreferences

Get/set user-level preferences (see Preferences section).

```tsx
const { getPreference, setPreference } = usePreferences()
```

### useTheme

Read/modify the current theme.

```tsx
{
  autoMode: boolean
  setTheme: (theme: 'light' | 'dark' | 'auto') => void
  theme: 'light' | 'dark' | 'auto'
}
```

### useTableColumns

Control List View table columns.

```tsx
{
  columns: Column[]
  LinkedCellOverride?: React.ComponentType
  moveColumn: (args: { fromIndex: number; toIndex: number }) => void
  resetColumnsState: () => void
  setActiveColumns: (columnNames: string[]) => void
  toggleColumn: (columnName: string) => void
}
```

### useDocumentEvents

Subscribe to cross-document updates outside the current editing scope.

```tsx
{
  mostRecentUpdate?: { entitySlug: string; id?: string; updatedAt: number }
  reportUpdate: (update: DocumentUpdate) => void
}
```

### useStepNav

Control the breadcrumb step-nav in the app header.

```tsx
{ setStepNav: (nav: StepNavItem[]) => void; stepNav: StepNavItem[] }
// StepNavItem = { label: string; url?: string }
```
```tsx
'use client'
import { type StepNavItem, useStepNav } from '@payloadcms/ui'
import { useEffect } from 'react'

export const MySetStepNavComponent: React.FC<{ nav: StepNavItem[] }> = ({ nav }) => {
  const { setStepNav } = useStepNav()
  useEffect(() => { setStepNav(nav) }, [setStepNav, nav])
  return null
}
```

### usePayloadAPI

Reactive REST requests against the Payload instance.

```tsx
const [{ data, isError, isLoading }, { setParams }] = usePayloadAPI(
  '/api/posts/123',
  { initialParams: { depth: 1 } }, // options: { initialData?, initialParams? }
)
```
```tsx
'use client'
import { usePayloadAPI } from '@payloadcms/ui'
const MyComponent = () => {
  const [{ data, isError, isLoading }, { setParams }] = usePayloadAPI(
    '/api/posts/123', { initialParams: { depth: 1 } },
  )
  if (isLoading) return <p>Loading...</p>
  if (isError) return <p>Error occurred while fetching data.</p>
  return (
    <div>
      <h1>{data?.title}</h1>
      <button onClick={() => setParams({ cacheBust: Date.now() })}>Refresh Data</button>
    </div>
  )
}
```

### useRouteTransition

Visual feedback during programmatic navigation.

```tsx
{ startRouteTransition: (callback: () => void) => void }
```
```tsx
'use client'
import { useRouteTransition } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
const MyComponent = () => {
  const router = useRouter()
  const { startRouteTransition } = useRouteTransition()
  const go = () => startRouteTransition(() => router.push('/somewhere'))
}
```

### useTranslation (client)

```tsx
'use client'
import { useTranslation } from '@payloadcms/ui'
export function MyClientComponent() {
  const { t, i18n } = useTranslation()
  return <li>{t('namespace1:key', { variable: 'value' })} — {i18n.language}</li>
}
```

> Server-side equivalents (no hooks): use the `payload`/`i18n`/`locale` props passed to RSC, plus `getTranslation` from `@payloadcms/translations`. See `13-custom-components.md`.

---

## 6. Page Metadata

Set base panel metadata via `admin.meta`; cascades **root → collection/global → view**, with lower levels overriding higher. All metadata integrates with the Next.js `generateMetadata` function and is injected into `<head>`. Metadata config is **declarative, not functional** — there are no separate `generateTitle`/`generateDescription`/`generateIcons` functions exposed; pass any valid Next.js `generateMetadata` properties.

`admin.meta` properties:
- `title` (string) — panel title
- `description` (string)
- `titleSuffix` (string) — appended to every page title; default `"- Payload"`
- `defaultOGImageType` — `'dynamic'` (default), `'static'`, or `'off'`
- `icons` — array of `{ rel, type, url }`
- `openGraph` — `{ description, images, siteName, title }`
- `robots` — meta tag value; default `'noindex, nofollow'`
- plus any other Next.js `generateMetadata` properties

### Root metadata
```typescript
admin: {
  meta: {
    title: 'My Admin Panel',
    description: 'The best admin panel in the world',
    icons: [{ rel: 'icon', type: 'image/png', url: '/favicon.png' }],
  },
}
```

### Collection metadata
```typescript
export const MyCollection: CollectionConfig = {
  admin: { meta: { title: 'My Collection', description: 'The best collection in the world' } },
}
```

### Global metadata
```typescript
export const MyGlobal: GlobalConfig = {
  admin: { meta: { title: 'My Global', description: 'The best admin panel in the world' } },
}
```

### View metadata
```typescript
admin: {
  views: {
    dashboard: { meta: { title: 'My Dashboard', description: 'The best dashboard in the world' } },
  },
}
```

### Icons
The `rel` attribute differentiates icon usage: `icon` (favicon), `apple-touch-icon` (Apple home screen), `mask-icon` (Safari).
```typescript
icons: [
  { rel: 'icon', type: 'image/png', url: '/favicon.png' },
  { rel: 'apple-touch-icon', type: 'image/png', url: '/apple-touch-icon.png' },
]
```

**Gotcha:** `robots: 'noindex, nofollow'` prevents indexing but not crawling. To block crawling, add a `robots.txt` (adjust path if you customized `config.routes.admin`):
```
User-agent: *
Disallow: /admin/
```

---

## 7. User Preferences

Preferences persist editor settings per-user across sessions and devices. Payload automatically persists: active columns/ordering in List Views, last active Locale, collapsed state of blocks/array/collapsible fields, and last-known Nav state.

### `payload-preferences` collection

Internal collection; each doc has:

| Field | Description |
|-------|-------------|
| `id` | Unique preference id |
| `key` | Unique preference key string |
| `user.value` | ID of logged-in user |
| `user.relationTo` | Collection slug of the user |
| `value` | Preference data (any shape) |
| `createdAt` / `updatedAt` | Timestamps |

Preferences are also accessible via REST and GraphQL APIs.

### usePreferences hook

Available **only within Admin Panel custom React components**. Both methods are async.

```typescript
const { getPreference, setPreference } = usePreferences()
const preference = await getPreference(key)   // read
await setPreference(key, value)               // write
```

Full example:
```typescript
'use client'
import React, { Fragment, useState, useEffect, useCallback } from 'react'
import { usePreferences } from '@payloadcms/ui'

const lastUsedColorsPreferenceKey = 'last-used-colors'

export function CustomComponent() {
  const { getPreference, setPreference } = usePreferences()
  const [lastUsedColors, setLastUsedColors] = useState([])

  const updateLastUsedColors = useCallback(
    (color) => {
      const colorAlreadyExists = lastUsedColors.indexOf(color) > -1
      if (!colorAlreadyExists) {
        const newLastUsedColors = [...lastUsedColors, color]
        setLastUsedColors(newLastUsedColors)
        setPreference(lastUsedColorsPreferenceKey, newLastUsedColors)
      }
    },
    [lastUsedColors, setPreference],
  )

  useEffect(() => {
    const asyncGetPreference = async () => {
      const fromPrefs = await getPreference(lastUsedColorsPreferenceKey)
      setLastUsedColors(fromPrefs)
    }
    asyncGetPreference()
  }, [getPreference])

  return (
    <div>
      <button type="button" onClick={() => updateLastUsedColors('red')}>Use red</button>
      {lastUsedColors && (
        <Fragment>
          <h5>Last used colors:</h5>
          <ul>{lastUsedColors?.map((c) => <li key={c}>{c}</li>)}</ul>
        </Fragment>
      )}
    </div>
  )
}
```

**Gotchas:**
- Preferences are stored per individual user; Payload auto-detects the user from the active auth method.
- `usePreferences` works only inside Admin Panel custom components.
- Both methods return Promises.

---

## 8. Preview (vs Live Preview)

**Preview** generates a direct link to your front-end app showing the document's data (a "Preview" button on the Edit View). This is distinct from **Live Preview**, which renders your app inside an iframe in the panel for real-time changes (configured via `admin.livePreview`).

Configure on a Collection/Global via `admin.preview`:

```typescript
import type { CollectionConfig } from 'payload'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    preview: ({ slug }) => `http://localhost:3000/${slug}`,
  },
  fields: [{ name: 'slug', type: 'text' }],
}
```

### Signature

`preview(doc, options)`:
- `doc` — document data being edited (includes unsaved changes)
- `options` — `{ locale, req, token }` where `token` is the authenticated user's JWT
- Returns: a string (absolute URL or relative path), or `null` to hide the button. May be async.

```typescript
// Fully-qualified URL from request
preview: (doc, { req }) => `${req.protocol}//${req.host}/${doc.slug}`

// Conditionally hide the button
preview: (doc) => (doc?.enabled ? `http://localhost:3000/${doc.slug}` : null)
```

### Draft Preview

Enables draft workflows. After clicking Preview, the front-end can enter "draft mode" and pass `draft: true` to queries — Payload then returns draft documents based on the `_status` field instead of published content. In Next.js, implement a custom `/preview` route that validates a preview secret, authenticates the user, enables Next.js Draft Mode, then redirects to the content.
