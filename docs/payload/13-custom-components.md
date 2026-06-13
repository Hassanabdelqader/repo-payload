> Source: https://payloadcms.com/docs/custom-components/overview, https://payloadcms.com/docs/custom-components/root-components, https://payloadcms.com/docs/custom-components/custom-views, https://payloadcms.com/docs/custom-components/document-views, https://payloadcms.com/docs/custom-components/edit-view, https://payloadcms.com/docs/custom-components/list-view (Payload CMS v3, Next.js App Router)

# Payload CMS v3 — Custom Components Reference

Custom Components let you override or inject React components throughout the Admin Panel: root chrome (Nav, logo, dashboard), whole Views, Document Views/tabs, Edit/List View slots, and field/cell components.

---

## 1. Server vs Client Component Model

- **Custom Components are React Server Components (RSC) by default.** They run on the server, can be `async`, and can query the database directly via the `payload` prop.
- To make a component a **Client Component**, add the `'use client'` directive at the top. Only Client Components may use React hooks (`@payloadcms/ui` hooks, `useState`, etc.).
- Payload **automatically detects and strips non-serializable default props** before rendering a Client Component. You cannot pass functions or the full (non-serializable) Payload Config across the server→client boundary.
- Everything sent across the boundary is serialized and transmitted in the HTML — be explicit about props and prefer Server Components, sending only what the client needs.

### Accessing config / locale / i18n

| Need | Server Component | Client Component |
|------|------------------|------------------|
| Config | `props.payload.config` (full, non-serializable) | `useConfig()` (serializable client config) |
| Locale | `props.locale` | `useLocale()` |
| i18n / translate | `props.i18n` + `getTranslation` from `@payloadcms/translations` | `useTranslation()` |
| Field config | `props.field` | `props.clientField` (non-serializable props removed) |

Server component reading config + running a query:
```typescript
export default async function MyServerComponent({ payload: { config }, locale }) {
  const page = await payload.findByID({ collection: 'pages', id: '123', locale })
  return <Link href={config.serverURL}>{page.title}</Link>
}
```

Client component using config:
```typescript
'use client'
import React from 'react'
import { useConfig } from '@payloadcms/ui'
export function MyClientComponent() {
  const { config: { serverURL } } = useConfig()
  return <Link href={serverURL}>Go Home</Link>
}
```

Server translation:
```typescript
import { getTranslation } from '@payloadcms/translations'
export default async function MyServerComponent({ i18n }) {
  return <p>{getTranslation(myTranslation, i18n)}</p>
}
```

### Performance gotchas
- In the admin panel import from `@payloadcms/ui` directly. In **front-end** apps use deep path imports for tree-shaking, e.g. `import { Button } from '@payloadcms/ui/elements/Button'`.
- Subscribe to single fields with `useFormFields` (selector) rather than re-rendering on all fields.

---

## 2. Referencing Components as String Paths

Components are referenced by **file path strings**, not direct imports — this keeps the Payload Config Node-compatible. Paths are relative to the project base dir (or `config.admin.importMap.baseDir`).

Syntax patterns:
- Default export: `'/components/Logout'`
- Named export with hash: `'/components/Logout#MyComponent'`
- Object form with `exportName`: `{ path: '/components/Logout', exportName: 'MyComponent' }`

Both named and default exports are supported.

### Passing custom props (clientProps / serverProps)

```typescript
admin: {
  components: {
    logout: {
      Button: {
        path: '/src/components/Logout#MyComponent',
        clientProps: { myCustomProp: 'Hello, World!' },
        // serverProps: { ... }  // for Server Components
      },
    },
  },
}
```
```typescript
export function MyComponent({ myCustomProp }: { myCustomProp: string }) {
  return <Link href="/admin/logout">{myCustomProp}</Link>
}
```
- `clientProps` — serializable props for Client Components.
- `serverProps` — props for Server Components.

---

## 3. The Import Map (`payload generate:importmap`)

Payload auto-generates an import map at `app/(payload)/admin/importMap.js` (or `src/app/...`) containing every custom component keyed by its path string.

Regenerated:
- at application startup,
- during Hot Module Replacement (HMR),
- manually via `payload generate:importmap`.

**Never edit `importMap.js` manually** — it is overwritten on the next startup/HMR. The `layout.tsx` that imports it **is** safe to edit.

Override its location:
```typescript
import path from 'path'
admin: {
  importMap: {
    baseDir: path.resolve(dirname, 'src'),
    importMapFile: path.resolve(dirname, 'app', '(payload)', 'custom-import-map.js'),
  },
}
```

---

## 4. Default Props Passed to Components

Every custom component automatically receives at least:
- `payload` — the Payload class instance (Server Components)
- `i18n` — the i18n object

Additional props vary by component type (Root, View, Document View, Edit/List slot, Field/Cell). Server vs Client variants exist for most (`*ServerProps` / `*ClientProps`).

Field components:
```typescript
// Server
import type { TextFieldServerComponent } from 'payload'
export const MyField: TextFieldServerComponent = ({ field: { name } }) =>
  <p>{`This field's name is ${name}`}</p>

// Client
'use client'
import type { TextFieldClientComponent } from 'payload'
export const MyField: TextFieldClientComponent = ({ clientField: { name } }) =>
  <p>{`This field's name is ${name}`}</p>
```

---

## 5. Root Components (`admin.components`)

High-level components affecting the whole panel. Configured under `admin.components`:

```typescript
import { buildConfig } from 'payload'
export default buildConfig({
  admin: { components: { /* root components */ } },
})
```

| Component | Purpose |
|-----------|---------|
| `actions` | Array of components rendered **within** the panel header. |
| `beforeDashboard` / `afterDashboard` | Arrays injected before/after the default Dashboard contents. |
| `beforeLogin` / `afterLogin` | Arrays injected before/after the default Login form. |
| `beforeNavLinks` / `afterNavLinks` | Arrays injected before/after the Nav links. |
| `settingsMenu` | Array injected into the gear-icon popup in the nav controls. |
| `Nav` | Replaces the entire sidebar / mobile menu. |
| `graphics.Icon` | Simplified square logo used in contexts like `Nav`. |
| `graphics.Logo` | Full logo used in contexts like the Login view. |
| `header` | Array injected **above** the Payload header (banners, notifications). |
| `logout.Button` | The sidebar logout button. |
| `providers` | Custom React Context providers wrapping the entire panel. |
| `views` | Override or create Views (see sections 6–9). |

Examples:

```typescript
// actions
admin: { components: { actions: ['/path/to/your/component'] } }
```
```typescript
export default function MyCustomAction() {
  return <button onClick={() => alert('Hello, world!')}>This is a custom action component</button>
}
```

```typescript
// before/after dashboard, login, navLinks (all arrays of paths)
admin: {
  components: {
    beforeDashboard: ['/path/to/your/component'],
    afterDashboard: ['/path/to/your/component'],
    beforeLogin: ['/path/to/your/component'],
    afterLogin: ['/path/to/your/component'],
    beforeNavLinks: ['/path/to/your/component'],
    afterNavLinks: ['/path/to/your/component'],
  },
}
```
```typescript
export default function MyBeforeDashboardComponent() {
  return <div>This is a custom component injected before the Dashboard.</div>
}
```

```typescript
// settingsMenu (use PopupList for native styling)
admin: { components: { settingsMenu: ['/path/to/your/component#MySettingsMenu'] } }
```
```typescript
'use client'
import { PopupList } from '@payloadcms/ui'
export function MySettingsMenu() {
  return (
    <PopupList.ButtonGroup>
      <PopupList.Button onClick={() => console.log('Action triggered')}>Custom Action</PopupList.Button>
      <PopupList.Button onClick={() => window.open('/admin/custom-page')}>Custom Page</PopupList.Button>
    </PopupList.ButtonGroup>
  )
}
```

```typescript
// Nav (single component, replaces whole sidebar)
admin: { components: { Nav: '/path/to/your/component' } }
```
```typescript
import { Link } from '@payloadcms/ui'
export default function MyCustomNav() {
  return <nav><ul><li><Link href="/dashboard">Dashboard</Link></li></ul></nav>
}
```

```typescript
// graphics
admin: { components: { graphics: { Icon: '/path/to/Icon', Logo: '/path/to/Logo' } } }
```
```typescript
export default function MyCustomLogo() { return <img src="/path/to/logo.png" alt="My Custom Logo" /> }
```

```typescript
// header (array)
admin: { components: { header: ['/path/to/your/component'] } }
```

```typescript
// logout button
admin: { components: { logout: { Button: '/path/to/your/component' } } }
```
```typescript
export default function MyCustomLogoutButton() {
  return <button onClick={() => alert('Logging out!')}>Log Out</button>
}
```

Notes:
- Actions can also be added to Edit View and List View via their own configs.
- Dashboard widgets can be set via `admin.dashboard`, or replace the whole Dashboard view (section 6).

---

## 6. Custom Views

Page-level components that replace built-in views or create new ones. Four scopes: **Root Views** (`/admin`), **Collection Views** (`/collections`), **Global Views** (`/globals`), and **Document Views**.

Configured under `admin.components.views`:

```typescript
const config = buildConfig({
  admin: {
    components: {
      views: {
        dashboard: { Component: '/path/to/MyCustomDashboard' },
      },
    },
  },
})
```

### View config properties

| Property | Required | Description |
|----------|----------|-------------|
| `Component` | Yes | Path to the React component. |
| `path` | Yes (for new views) | URL path(s) parsed by `path-to-regexp`; must start with `/`. |
| `exact` | No | Match only when path exactly equals `usePathname()`. |
| `strict` | No | Trailing slashes must match exactly. |
| `sensitive` | No | Case-sensitive matching. |
| `meta` | No | Page metadata overrides. |

### Adding a brand-new view
```typescript
admin: {
  components: {
    views: {
      myCustomView: {
        Component: '/path/to/MyCustomView#MyCustomViewComponent',
        path: '/my-custom-view',
      },
    },
  },
}
```

### Root Views (override built-ins or add new)
```typescript
admin: {
  components: {
    views: {
      dashboard: { Component: '/path/to/Dashboard' },
      account: { Component: '/path/to/Account' },
      // [key: string]: { Component, path, ... }  // custom root views
    },
  },
}
```

### Collection / Global Views
```typescript
// Collection
export const MyCollectionConfig: CollectionConfig = {
  admin: {
    components: {
      views: {
        list: { Component: '/path/to/ListView' },
        edit: { default: { Component: '/path/to/EditView' } },
      },
    },
  },
}

// Global (no list view)
export const MyGlobalConfig = {
  admin: { components: { views: { edit: { default: { Component: '/path/to/EditView' } } } } },
}
```

### Props — `AdminViewServerProps`
```typescript
interface AdminViewServerProps {
  initPageResult: {
    req: { user?; payload?; i18n? }
    payload: Payload
    permissions: any
    locale?: string
    visibleEntities?: any
  }
  clientConfig: object
  importMap: object
  params: Record<string, string>
  searchParams: Record<string, string>
  i18n: object
  payload: Payload
}
```
> Document Views and List Views receive different prop sets (sections 7–9).

Basic view:
```typescript
import type { AdminViewServerProps } from 'payload'
import { Gutter } from '@payloadcms/ui'
import React from 'react'
export function MyCustomView(props: AdminViewServerProps) {
  return <Gutter><h1>Custom Root View</h1><p>Page content here</p></Gutter>
}
```

Using the default template (keeps nav/header chrome):
```typescript
import type { AdminViewServerProps } from 'payload'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'

export function MyCustomView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  return (
    <DefaultTemplate
      i18n={initPageResult.req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={initPageResult.req.payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={initPageResult.req.user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter><h1>Custom View with Default Template</h1></Gutter>
    </DefaultTemplate>
  )
}
```

### Gotchas
1. **Routes cascade** — unless `exact: true`, a route matches any URL that *starts with* the path.
2. **Security is manual** — custom views are public by default. Check `initPageResult.req.user` yourself:
   ```typescript
   export function MyCustomView({ initPageResult }: AdminViewServerProps) {
     const { req: { user } } = initPageResult
     if (!user) return <p>You must be logged in to view this page.</p>
     return <Gutter><h1>Protected Content</h1></Gutter>
   }
   ```
3. Root Views use `AdminViewServerProps`; List/Document Views differ.

---

## 7. Document Views

Configured via `admin.components.views.edit` in a Collection/Global. Scoped to `/collections/:slug/:id` (or `/globals/:slug`).

```typescript
export const MyCollectionOrGlobalConfig: CollectionConfig = {
  admin: {
    components: {
      views: {
        edit: {
          default: { Component: '/path/to/MyCustomEditView' },
          // also: root, api, versions, version, livePreview, [key: string]
        },
      },
    },
  },
}
```

Built-in document view keys:

| Key | Purpose |
|-----|---------|
| `root` | Completely take over the entire Document View layout (tabs + all nested views). You must render all controls/tabs yourself. |
| `default` | Primary editing interface (the "Edit" tab). Use this to customize only the main editor without replacing tabs. |
| `api` | REST API JSON response for the doc ("API" tab). |
| `versions` | Version history ("Versions" tab). |
| `version` | Edit an individual version ("Version" tab). |
| `livePreview` | Live Preview interface ("Live Preview" tab). |
| `[key: string]` | Custom views with arbitrary keys. |

### Custom tabs

```typescript
export const MyCollection: CollectionConfig = {
  slug: 'my-collection',
  admin: {
    components: {
      views: {
        edit: {
          myCustomView: {
            Component: '/path/to/MyCustomView',
            path: '/my-custom-tab',
            tab: { Component: '/path/to/MyCustomTabComponent' },
          },
          anotherCustomView: {
            Component: '/path/to/AnotherCustomView',
            path: '/another-custom-view',
            tab: { label: 'Another Custom View', href: '/another-custom-view', order: '100' },
          },
        },
      },
    },
  },
}
```

Tab config options: `label`, `href` (defaults to `path`), `order` (sequence; applies to default + custom tabs), `Component` (server or client).

Tab components:
```typescript
// Server
import type { DocumentTabServerProps } from 'payload'
import { Link } from '@payloadcms/ui'
export function MyCustomTabComponent(props: DocumentTabServerProps) {
  return <Link href="/my-custom-tab">This is a custom Document Tab (Server)</Link>
}
```
```typescript
// Client
'use client'
import type { DocumentTabClientProps } from 'payload'
import { Link } from '@payloadcms/ui'
export function MyCustomTabComponent(props: DocumentTabClientProps) {
  return <Link href="/my-custom-tab">This is a custom Document Tab (Client)</Link>
}
```

Edit/Document View components accept `DocumentViewServerProps` or `DocumentViewClientProps`. `root` replaces the standard layout entirely.

---

## 8. Edit View

### Swap the entire Edit View
```typescript
admin: {
  components: { views: { edit: { default: { Component: '/path/to/MyCustomEditViewComponent' } } } },
}
```
Components accept `DocumentViewServerProps` | `DocumentViewClientProps`.

### Slots (override individual controls instead of the whole view)

For **Collections** use `admin.components.edit.*`:
```typescript
export const MyCollection: CollectionConfig = {
  admin: {
    components: {
      edit: {
        SaveButton: '/path/to/CustomSaveButton',
        SaveDraftButton: '/path/to/CustomSaveDraftButton',
        PublishButton: '/path/to/CustomPublishButton',
        UnpublishButton: '/path/to/MyUnpublishButton',
        PreviewButton: '/path/to/CustomPreviewButton',
        beforeDocumentControls: ['/path/to/CustomComponent'],
        editMenuItems: ['/path/to/CustomEditMenuItem'],
        Description: '/path/to/MyDescriptionComponent',
        Status: '/path/to/CustomStatus',
        Upload: '/path/to/MyUploadComponent#MyUploadServer',
      },
    },
  },
}
```

For **Globals** use `admin.components.elements.*` (same slots **except** `Upload` and `editMenuItems`):
```typescript
export const MyGlobal: GlobalConfig = {
  admin: { components: { elements: { SaveButton: '/path/to/CustomSaveButton' /* ... */ } } },
}
```

Config-path summary:

| Slot | Collections | Globals |
|------|------------|---------|
| SaveButton | `edit.SaveButton` | `elements.SaveButton` |
| SaveDraftButton | `edit.SaveDraftButton` | `elements.SaveDraftButton` |
| PublishButton | `edit.PublishButton` | `elements.PublishButton` |
| UnpublishButton | `edit.UnpublishButton` | `elements.UnpublishButton` |
| PreviewButton | `edit.PreviewButton` | `elements.PreviewButton` |
| beforeDocumentControls | `edit.beforeDocumentControls` | `elements.beforeDocumentControls` |
| editMenuItems | `edit.editMenuItems` | N/A |
| Description | `edit.Description` | `elements.Description` |
| Status | `edit.Status` | `elements.Status` |
| Upload | `edit.Upload` | N/A |

Slot examples (each has `*ServerProps` / `*ClientProps` types):

```typescript
// SaveButton
'use client'
import { SaveButton } from '@payloadcms/ui'
import type { SaveButtonClientProps } from 'payload'
export function MySaveButton(props: SaveButtonClientProps) { return <SaveButton label="Save" /> }
```
```typescript
// SaveDraftButton / PublishButton require versions.drafts: true
'use client'
import { PublishButton } from '@payloadcms/ui'
export function MyPublishButton() { return <PublishButton label="Publish" /> }
```
```typescript
// UnpublishButton
import { UnpublishButton } from '@payloadcms/ui'
import type { UnpublishButtonServerProps } from 'payload'
export function MyUnpublishButton(props: UnpublishButtonServerProps) { return <UnpublishButton label="Unpublish" /> }
```
```typescript
// PreviewButton requires admin.preview function
'use client'
import { PreviewButton } from '@payloadcms/ui'
import type { PreviewButtonClientProps } from 'payload'
export function MyPreviewButton(props: PreviewButtonClientProps) { return <PreviewButton /> }
```
```typescript
// beforeDocumentControls (renders before Save/Publish)
'use client'
import type { BeforeDocumentControlsClientProps } from 'payload'
export function MyControl(props: BeforeDocumentControlsClientProps) { return <div>Custom control button</div> }
```
```typescript
// editMenuItems (3-dot dropdown; Collections only) — server variant
import type { EditMenuItemsServerProps } from 'payload'
export const EditMenuItems = async (props: EditMenuItemsServerProps) => {
  const href = `/custom-action?id=${props.id}`
  return (<><a href={href}>Custom Edit Menu Item</a><a href={href}>Another</a></>)
}
```
```typescript
// editMenuItems — client variant (use PopupList.Button for native styling)
'use client'
import { PopupList } from '@payloadcms/ui'
import type { EditMenuItemsClientProps } from 'payload'
export const EditMenuItems = (props: EditMenuItemsClientProps) => (
  <PopupList.ButtonGroup>
    <PopupList.Button onClick={() => console.log('clicked')}>Custom Edit Menu Item</PopupList.Button>
  </PopupList.ButtonGroup>
)
```
```typescript
// Description (shared between Edit and List views)
'use client'
import type { ViewDescriptionClientProps } from 'payload'
export function MyDescriptionComponent(props: ViewDescriptionClientProps) { return <div>Custom description component</div> }
```
```typescript
// Status (draft/published; requires versions.drafts: true)
export const Posts: CollectionConfig = {
  slug: 'posts',
  versions: { drafts: true },
  admin: { components: { edit: { Status: '/path/to/CustomStatus' } } },
}
```

### Upload slot (Collections only, requires `upload`)
Server wrapper:
```typescript
import React from 'react'
import type { PayloadServerReactComponent, SanitizedCollectionConfig } from 'payload'
import { CustomUploadClient } from './MyUploadComponent.client'

export const MyUploadServer: PayloadServerReactComponent<
  SanitizedCollectionConfig['admin']['components']['edit']['Upload']
> = (props) => (
  <div><h2>Custom Upload Interface</h2><CustomUploadClient {...props} /></div>
)
```
Client part — **must** integrate with Payload's form system; a plain `<input type="file" />` will not work. Use the built-in `<Upload>` component:
```typescript
'use client'
import { Upload, useDocumentInfo } from '@payloadcms/ui'
export const CustomUploadClient = () => {
  const { collectionSlug, docConfig, initialState } = useDocumentInfo()
  return (
    <Upload
      collectionSlug={collectionSlug}
      initialState={initialState}
      uploadConfig={'upload' in docConfig ? docConfig.upload : undefined}
    />
  )
}
```

---

## 9. List View (Collections only)

Globals have no List View (single documents). List Views are wrapped in a `ListQueryProvider`, so client children can call `useListQuery()`.

### Swap the entire List View
```typescript
export const MyCollection: CollectionConfig = {
  admin: { components: { views: { list: { Component: '/path/to/MyCustomListView' } } } },
}
```
```typescript
// Server
import type { ListViewServerProps } from 'payload'
export function MyCustomServerListView(props: ListViewServerProps) { return <div>This is a custom List View (Server)</div> }
```
```typescript
// Client
'use client'
import type { ListViewClientProps } from 'payload'
export function MyCustomClientListView(props: ListViewClientProps) { return <div>This is a custom List View (Client)</div> }
```

Keep the built-in table while wrapping it:
```typescript
'use client'
import type { ListViewClientProps } from 'payload'
import { DefaultListView } from '@payloadcms/ui'
export function MyCustomClientListView(props: ListViewClientProps) {
  return (<div><h1>My Custom Header</h1><DefaultListView {...props} /></div>)
}
```

### `ListViewServerProps` (= all client props plus)
`collectionConfig`, `data` (paginated: docs/totalDocs/page/totalPages), `limit`, `listPreferences`, `listSearchableFields`, `i18n`, `locale`, `params`, `payload`, `permissions`, `searchParams`, `user`.

### `ListViewClientProps`
`collectionSlug`, `columnState`, `disableBulkDelete`, `disableBulkEdit`, `disableQueryPresets`, `enableRowSelections`, `hasCreatePermission`, `hasDeletePermission`, `hasTrashPermission`, `newDocumentURL`, `renderedFilters`, `resolvedFilterOptions`, `viewType`, `Table` (pre-rendered node), and slot nodes `BeforeList`, `BeforeListTable`, `AfterList`, `AfterListTable`, `Description`, `listMenuItems`.

### Slots (inject without replacing the view)
Each is an **array** of paths under `admin.components.*`: `beforeList`, `beforeListTable`, `afterList`, `afterListTable`; plus `Description` (single).

```typescript
export const MyCollection: CollectionConfig = {
  admin: {
    components: {
      beforeList: ['/path/to/MyBeforeListComponent'],
      beforeListTable: ['/path/to/MyBeforeListTableComponent'],
      afterList: ['/path/to/MyAfterListComponent'],
      afterListTable: ['/path/to/MyAfterListTableComponent'],
      Description: '/path/to/MyDescriptionComponent',
    },
  },
}
```
```typescript
// Server slot (each has BeforeListServerProps / BeforeListTableServerProps / AfterListServerProps / AfterListTableServerProps)
import type { BeforeListServerProps } from 'payload'
export function MyBeforeListComponent(props: BeforeListServerProps) { return <div>custom beforeList (Server)</div> }
```
```typescript
// Client slot
'use client'
import type { AfterListTableClientProps } from 'payload'
export function MyAfterListTableComponent(props: AfterListTableClientProps) { return <div>custom afterListTable (Client)</div> }
```

Slot client props (base): `collectionSlug`, `hasCreatePermission`, `hasDeletePermission`, `hasTrashPermission`, `newDocumentURL`. Server slots additionally receive: `collectionConfig`, `data`, `limit`, `listPreferences`, `listSearchableFields`, `i18n`, `payload`, `permissions`, `user`.

`Description` is shared between List and Edit views — types `ViewDescriptionServerProps` / `ViewDescriptionClientProps`.

### Gotchas
1. Only **Collections** have a List View.
2. List Views are wrapped in `ListQueryProvider` → use `useListQuery()` in client children.
3. The List View provides bulk delete/edit/publish operations (toggle via `disableBulkDelete` / `disableBulkEdit`).
4. Choose server vs client deliberately: server slots can query the DB and see user data; client slots handle interactivity.
