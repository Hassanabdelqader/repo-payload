---
name: payload-add-collection
description: Scaffold a new Payload CMS collection (or global) with fields, access control, hooks, and admin options, register it in the config, and regenerate types. Use when the user wants to add a new collection/global/content type/model to a Payload project, add fields to an existing collection, or model new content in payload.config.ts.
---

# Add a Payload collection (or global)

References: [`docs/payload/03-collections-globals.md`](../../../docs/payload/03-collections-globals.md),
[`05-fields.md`](../../../docs/payload/05-fields.md),
[`06-access-control.md`](../../../docs/payload/06-access-control.md),
[`08-hooks.md`](../../../docs/payload/08-hooks.md).

## 1. Collection vs Global

- **Collection** = many documents of one shape (Posts, Users, Media). Use for repeating content.
- **Global** = a single document (Site Settings, Header, Footer). Use for one-off content.

See the comparison table in `03-collections-globals.md`.

## 2. Pick fields

Use the **`payload-field-picker`** skill / `05-fields.md` to choose field types. Remember:
- **Data fields** need a `name` (text, number, relationship, array, blocks, upload, richText…).
- **Presentational fields** don't store data (`row`, `collapsible`, `ui`, unnamed `tabs`).

## 3. Write the collection file

Create `src/collections/<Name>.ts` (or wherever the project keeps them — match existing layout):

```ts
import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'updatedAt'],
    group: 'Content',
  },
  access: {
    read: () => true,                              // public read
    create: ({ req: { user } }) => Boolean(user),  // authed create
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', unique: true, index: true },
    { name: 'content', type: 'richText' },
    { name: 'author', type: 'relationship', relationTo: 'users' },
  ],
  // hooks: { beforeChange: [...] },               // see 08-hooks.md
  // versions: { drafts: true },                   // see 16-versions-localization.md
  // timestamps: true (default)
}
```

For a **Global**, use `GlobalConfig` with `slug` + `fields` (no `auth`/`upload`/list options).

## 4. Register it in the config

Import and add it to `collections` (or `globals`) in `payload.config.ts`:

```ts
import { Posts } from './src/collections/Posts'
// ...
collections: [Posts, /* ...others */],
```

## 5. Regenerate types & verify

```bash
npx payload generate:types     # updates payload-types.ts
npm run dev                     # check it appears in /admin and validates
```

Import the generated type where you consume the data: `import type { Post } from '@/payload-types'`.

## Checklist
- [ ] `slug` is unique and URL-safe
- [ ] `admin.useAsTitle` set to a sensible field
- [ ] Access control set for **all four** ops (default-deny unless public read is intended)
- [ ] Relationships point at valid collection slugs
- [ ] Types regenerated; collection shows up in the admin panel
