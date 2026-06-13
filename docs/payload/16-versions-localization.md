> Source: https://payloadcms.com/docs/versions/overview, /versions/drafts, /versions/autosave, /configuration/localization, /configuration/i18n (Payload CMS v3, Next.js-native). Fetched 2026-06-13.

# Payload CMS v3 — Versions, Drafts, Autosave, Localization & i18n

---

# Part 1 — Versions

Versions maintain a running history of changes over time. When enabled, Payload creates a **separate database collection** (`_{slug}_versions`) that stores document versions while the original collection structure stays unchanged.

## 1.1 Three modes

1. **Versions only (drafts disabled)** — a new version is created on every update; functions as an audit log. The newest version is always treated as "published." Good for collections like `users`, where all changes are immediately live.
2. **Versions + Drafts** — control which documents are published vs. drafted. Enables Access Control to distinguish who sees published vs. draft documents. You can save draft versions that are newer than the published version before going live.
3. **Versions + Drafts + Autosave** — the Admin UI automatically saves edits to a new `draft` version as you type, preventing data loss while keeping published content untouched.

## 1.2 Collection configuration

Add the `versions` key. Use `true` for defaults, or an object:

```typescript
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  versions: {
    maxPerDoc: 100,
    drafts: true,
  },
  fields: [/* ... */],
}
```

| Option | Description |
|--------|-------------|
| `maxPerDoc` | Integer — max versions kept per document. Default `100`. `0` = unlimited. Oldest versions are pruned beyond the limit. |
| `drafts` | Enable drafts mode. Boolean, or an object with draft options (see Part 2). |

## 1.3 Global configuration

```typescript
import type { GlobalConfig } from 'payload'

export const Header: GlobalConfig = {
  slug: 'header',
  versions: {
    max: 20,
    drafts: true,
  },
  fields: [/* ... */],
}
```

| Option | Description |
|--------|-------------|
| `max` | Integer — max versions kept per global. |
| `drafts` | Enable drafts mode. Boolean or options object. |

## 1.4 Database impact

A version document looks like:

```json
{
  "_id": "unique-version-id",
  "parent": "parent-document-id",
  "autosave": false,
  "version": { "...": "full document data" },
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

Global versions omit `parent` (each global has its own versions collection).

## 1.5 REST API endpoints

Collections:
- `GET /api/{collectionSlug}/versions` — find paginated versions
- `GET /api/{collectionSlug}/versions/:id` — find a specific version
- `POST /api/{collectionSlug}/versions/:id` — restore a version

Globals:
- `GET /api/globals/{globalSlug}/versions`
- `GET /api/globals/{globalSlug}/versions/:id`
- `POST /api/globals/{globalSlug}/versions/:id`

## 1.6 Local API methods

```typescript
// Find collection versions
const result = await payload.findVersions({
  collection: 'posts', // required
  depth: 2,
  page: 1,
  limit: 10,
  where: {},
  sort: '-createdAt',
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
})

// Find one collection version by ID
const result = await payload.findVersionByID({
  collection: 'posts', // required
  id: '507f1f77bcf86cd799439013', // required
  depth: 2,
  locale: 'en',
  fallbackLocale: false,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
})

// Restore a collection version
const result = await payload.restoreVersion({
  collection: 'posts', // required
  id: '507f1f77bcf86cd799439013', // required
  depth: 2,
  user: dummyUser,
  overrideAccess: false,
  showHiddenFields: true,
})
```

Global equivalents:

```typescript
await payload.findGlobalVersions({ slug: 'header', /* ...same options */ })
await payload.findGlobalVersionByID({ slug: 'header', id: '...', /* ... */ })
await payload.restoreGlobalVersion({ slug: 'header', id: '...', /* ... */ })
```

## 1.7 GraphQL operations

Collections: `version{Singular}` (findVersionByID), `versions{Plural}` (findVersions), `restoreVersion{Singular}` (mutation).
Globals: `version{Label}`, `versions{Label}`, `restoreVersion{Label}`.

## 1.8 Access control

The `readVersions` access control function controls who can read versions, automatically restricting Admin UI version viewing based on permissions.

---

# Part 2 — Drafts

Drafts require Versions to be enabled. They let you save progress without publishing — ideal for preview environments.

## 2.1 Enabling drafts

```typescript
// Minimal
versions: {
  drafts: true,
}

// With options
versions: {
  drafts: {
    autosave: true,
    validate: false,
    schedulePublish: true,
    localizeStatus: false,
  },
}
```

| Option | Description |
|--------|-------------|
| `autosave` | Auto-save progress while editing. `true` or an autosave options object (see Part 3). |
| `localizeStatus` | (Beta) Localize the `_status` field when using localization. Default `false`. |
| `schedulePublish` | Permit scheduling publish/unpublish events in the future. |
| `validate` | Validate draft documents when saved. Default `false`. |

## 2.2 The `_status` field

Payload injects a `_status` field tracking publication state:

- **draft** — never published; only draft versions exist.
- **published** — published with no newer drafts.
- **changed** — published but with newer unpublished drafts.

## 2.3 The `draft` parameter

When drafts are enabled, REST, GraphQL, and Local APIs expose a `draft` parameter on `create`, `update`, `find`, and `findByID`.

```typescript
// REST
POST /api/your-collection?draft=true

// Local API
await payload.create({
  collection: 'your-collection',
  data: { title: 'My Page' },
  draft: true,
})

// GraphQL
mutation {
  createYourCollection(data: { /* ... */ }, draft: true) { id }
}
```

**For writes:**
- `draft: true` → skips required-field validation; writes **only** to the versions table (main collection unchanged on update).
- `draft: false` / omitted → enforces validation; writes to **both** the main collection and the versions table.

**For reads:**
- `draft: true` → returns the **most recent version** from the versions table (ignores the published main-collection row), regardless of publication status.
- `draft: false` / omitted → returns the published document from the main collection.

### `draft` parameter vs `_status` field

- **`draft` parameter** — controls validation strictness and write location. Does NOT control publication state.
- **`_status` field** — indicates published vs. draft. Defaults to `'draft'` when not specified. Set explicitly to `'published'` or `'draft'`.

### Behavior reference table

| Operation | `draft` param | `_status` in data | Result |
|-----------|---------------|-------------------|--------|
| Create | true or false | omitted | Main collection, `_status: 'draft'` |
| Create | true or false | `'published'` | Main collection, `_status: 'published'` |
| Update | true | omitted/`'draft'` | Versions table only; main unchanged |
| Update | true | `'published'` | Main collection as published (overrides) |
| Update | false/omitted | omitted | Main collection, `_status: 'draft'` |
| Update | false/omitted | `'published'` | Main collection, `_status: 'published'` |

> GOTCHA: Setting `_status: 'draft'` alone does NOT bypass required-field validation — use `draft: true` to save incomplete documents.

## 2.4 Querying drafts

```typescript
// Read the latest draft version
const draftDoc = await payload.findByID({
  collection: 'pages',
  id: '123',
  draft: true,
})
```

> GOTCHA: The `draft` argument alone does **not** restrict documents with `_status: 'draft'` from being returned. Use Access Control to prevent unauthenticated access to drafts.

## 2.5 Access control — restricting draft visibility

```typescript
import type { CollectionConfig } from 'payload'

export const Pages: CollectionConfig = {
  slug: 'pages',
  access: {
    read: ({ req }) => {
      if (req.user) return true
      return {
        _status: { equals: 'published' },
      }
    },
  },
  versions: {
    drafts: true,
  },
}
```

For collections with **existing documents** that predate `_status` (the field will be missing), account for both cases:

```typescript
access: {
  read: ({ req }) => {
    if (req.user) return true
    return {
      or: [
        { _status: { equals: 'published' } },
        { _status: { exists: false } },
      ],
    }
  },
}
```

## 2.6 Access control — restricting who can publish

```typescript
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  access: {
    update: ({ req: { user } }) => {
      if (!user) return false
      if (user?.role === 'admin') return true
      // Editors can only modify drafts
      return {
        _status: { equals: 'draft' },
      }
    },
  },
  versions: {
    drafts: true,
  },
}
```

When such a constraint blocks publishing, the Admin UI automatically hides the Publish/Unpublish buttons and prevents scheduled publish jobs from executing for restricted users.

## 2.7 Scheduled publishing

```typescript
versions: {
  drafts: {
    schedulePublish: true,
  },
}
```

> CRITICAL: A configured [Jobs queue](../jobs-queue/overview) is required. Scheduled publish/unpublish run as background jobs; without a jobs processor they never execute.

## 2.8 Unpublish / revert

Unpublishing sets `_status: 'draft'`:

```typescript
await payload.update({
  collection: 'pages',
  id: '123',
  data: { _status: 'draft' },
})
```

For a published doc with newer draft changes, the Admin UI shows a **revert** button that creates a new version reflecting the last published state while preserving all draft versions.

---

# Part 3 — Autosave

Autosave extends Drafts to automatically save changes as drafts at a configurable interval. **Requires Versions and Drafts enabled.**

| Option | Type | Description |
|--------|------|-------------|
| `interval` | number | Milliseconds between autosaves (debounced). Default `800`. |
| `showSaveDraftButton` | boolean | Show the "Save as draft" button even when autosave is active. Default `false`. |

```typescript
import type { CollectionConfig } from 'payload'

export const Pages: CollectionConfig = {
  slug: 'pages',
  access: {
    read: ({ req }) => {
      if (req.user) return true
      return {
        _status: { equals: 'published' },
      }
    },
  },
  versions: {
    drafts: {
      autosave: true,
      // Or configure with options:
      // autosave: {
      //   interval: 1500,
      //   showSaveDraftButton: true,
      // },
    },
  },
}
```

- Update operations expose an `autosave` argument; when `true`, Payload treats the update as an autosave event (used primarily by the Admin UI but available to custom code).
- **Storage:** Rather than creating a new version every interval (which would clutter `_versions`), Payload creates a **single** autosave version and updates it on each subsequent autosave, keeping the version history clean.

---

# Part 4 — Localization

Localization manages **content data** translations across unlimited locales (distinct from i18n, which translates the Admin UI). It operates at the **field level**.

## 4.1 Basic config

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  localization: {
    locales: ['en', 'es', 'de'],
    defaultLocale: 'en',
  },
})
```

| Option | Description |
|--------|-------------|
| `locales` | Array of supported languages — strings or full locale objects. |
| `defaultLocale` | Required. Documents default to this locale if none specified. |
| `fallback` | Boolean enabling fallback (default `true`). If disabled, unlocalized values aren't populated unless explicitly requested. |
| `filterAvailableLocales` | Function filtering which locales appear in the admin selector based on request context. |

## 4.2 Locale objects

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  localization: {
    locales: [
      {
        label: 'English',
        code: 'en',
      },
      {
        label: 'Arabic',
        code: 'ar',
        rtl: true, // right-to-left text alignment in admin
      },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
})
```

| Property | Description |
|----------|-------------|
| `code` | Unique identifier used throughout APIs as `locale`/`fallbackLocale`. |
| `label` | UI selector text (string or i18n key object). |
| `rtl` | Boolean — sets admin UI right-to-left when `true`. |
| `fallbackLocale` | A single locale code or array of codes forming a fallback chain. |

## 4.3 filterAvailableLocales

Restrict visible locales per user/tenant:

```typescript
localization: {
  defaultLocale: 'en',
  locales: ['en', 'es'],
  filterAvailableLocales: async ({ req, locales }) => {
    if (getTenantFromCookie(req.headers, 'text')) {
      const fullTenant = await req.payload.findByID({
        id: getTenantFromCookie(req.headers, 'text') as string,
        collection: 'tenants',
        req,
      })
      if (fullTenant && fullTenant.supportedLocales?.length) {
        return locales.filter((locale) => {
          return fullTenant.supportedLocales?.includes(
            locale.code as 'en' | 'es',
          )
        })
      }
    }
    return locales
  },
}
```

## 4.4 Field-level localization

```typescript
{
  name: 'title',
  type: 'text',
  localized: true,
}
```

- All named fields support `localized: true`.
- Complex types (arrays, blocks) automatically localize nested fields when the parent is localized.
- Enabling `localized: true` converts storage to locale-keyed objects.

> CRITICAL GOTCHA: Changing a field's `localized` status on an existing field changes the DB structure and **causes data loss**. Plan migrations carefully.

## 4.5 Querying localized documents

REST:

```javascript
fetch('https://localhost:3000/api/pages?locale=es&fallback-locale=none');
```

- `locale` — desired locale.
- `fallback-locale` — a fallback locale code, or `'null'` / `'false'` / `'none'` to disable.

GraphQL:

```graphql
query {
  Posts(locale: de, fallbackLocale: none) {
    docs { title }
  }
}
```

- Locale codes are auto-formatted (dashes/special chars → underscores).
- `fallbackLocale` accepts a single locale, array of locales, or `none`.
- The top-level locale applies to nested relationship fields (overridable).

Local API:

```typescript
const posts = await payload.find({
  collection: 'posts',
  locale: 'es',
  fallbackLocale: false,
})
```

- `fallbackLocale` accepts valid locale(s), array, `'null'`, `'false'`, `false`, or `'none'`.

## 4.6 Retrieve all locales at once

REST and Local APIs accept `'all'` or `'*'` as the locale to return every locale's data. Field values come back as full locale-keyed objects instead of single translated values.

## 4.7 Status localization (experimental / beta)

Manage publication status independently per locale for draft-enabled collections/globals.

Step 1 — enable the experimental flag:

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  experimental: {
    localizeStatus: true,
  },
})
```

Step 2 — enable per collection/global:

```typescript
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  versions: {
    drafts: {
      localizeStatus: true,
    },
  },
}
```

When enabled, status becomes locale-keyed:

```typescript
status: {
  en: 'published',
  es: 'draft',
  de: 'published',
}
```

When disabled, status is a single string representing the latest status across locales.

---

# Part 5 — i18n (Admin UI Translations)

i18n translates the **Admin Panel interface** into 30+ languages so editors can navigate and read API error messages in their preferred language. English is the default; language is auto-detected from the request `accept-language` header.

## 5.1 Installation & basic config

```bash
pnpm install @payloadcms/translations
```

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  i18n: {
    // ...
  },
})
```

| Option | Purpose |
|--------|---------|
| `fallbackLanguage` | Language used when the user's preferred language isn't supported. Default `'en'`. |
| `translations` | Object of custom translations keyed by language code. |
| `supportedLanguages` | Object defining supported languages with their translation packs. |

## 5.2 Adding languages

```typescript
import { buildConfig } from 'payload'
import { en } from '@payloadcms/translations/languages/en'
import { de } from '@payloadcms/translations/languages/de'

export default buildConfig({
  i18n: {
    supportedLanguages: { en, de },
  },
})
```

> Only support the languages you need to keep the bundled JavaScript small.

## 5.3 Custom translations

Inject custom keys or override existing ones. Variables use `{{variable}}` syntax:

```typescript
i18n: {
  translations: {
    en: {
      custom: {
        key1: 'Translation with {{variable}}',
      },
      general: {
        dashboard: 'Home',
      },
    },
  },
}
```

## 5.4 Project (config) translations

Collections, globals, and fields support multilingual labels/metadata via objects keyed by language code:

```typescript
import type { CollectionConfig } from 'payload'

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: {
    singular: { en: 'Article', es: 'Artículo' },
    plural: { en: 'Articles', es: 'Artículos' },
  },
  admin: {
    group: { en: 'Content', es: 'Contenido' },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: { en: 'Title', es: 'Título' },
      admin: {
        placeholder: { en: 'Enter title', es: 'Introduce el título' },
      },
    },
  ],
}
```

## 5.5 Backend usage (Node.js)

Language is set on the incoming request before handling. Access via `req.i18n` and translate with `req.t('namespace:key')`.

## 5.6 Typed custom translations

Shared translations file:

```typescript
// custom-translations.ts
import { enTranslations } from '@payloadcms/translations/languages/en'
import type { NestedKeysStripped } from '@payloadcms/translations'

export const customTranslations = {
  en: {
    general: {
      myCustomKey: 'My custom english translation',
    },
    fields: {
      addLabel: 'Add!',
    },
  },
}

export type CustomTranslationsObject = typeof customTranslations.en &
  typeof enTranslations
export type CustomTranslationsKeys =
  NestedKeysStripped<CustomTranslationsObject>
```

Wire into config:

```typescript
import { buildConfig } from 'payload'
import { customTranslations } from './custom-translations'

export default buildConfig({
  i18n: {
    translations: customTranslations,
  },
})
```

Use in a custom client component:

```typescript
'use client'
import type React from 'react'
import { useTranslation } from '@payloadcms/ui'
import type {
  CustomTranslationsObject,
  CustomTranslationsKeys,
} from '../custom-translations'

export const MyComponent: React.FC = () => {
  const { i18n, t } = useTranslation<
    CustomTranslationsObject,
    CustomTranslationsKeys
  >()

  return t('general:myCustomKey')
}
```

Use in a field label:

```typescript
import type { TFunction } from '@payloadcms/translations'
import type { Field } from 'payload'
import { CustomTranslationsKeys } from '../custom-translations'

const field: Field = {
  name: 'myField',
  type: 'text',
  label: ({ t: defaultT }) => {
    const t = defaultT as TFunction<CustomTranslationsKeys>
    return t('fields:addLabel')
  },
}
```

## 5.7 Notes / gotchas

- i18n (UI translations) is distinct from localization (data translations).
- Translation variables use the `{{variable}}` interpolation syntax.
- Share custom translation objects between the config and components for correct typing.
- Users change their language via account settings / User Preferences.
