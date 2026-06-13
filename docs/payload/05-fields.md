> Source: https://payloadcms.com/docs/fields/overview (and each field-type page under https://payloadcms.com/docs/fields/*) — Payload CMS v3 (Next.js-native). Fetched 2026-06-13.

# Payload CMS v3 — Field Reference

Fields are the building blocks of Payload. They define the schema of Collections and Globals, control the Admin Panel UI, and shape the REST/GraphQL/Local API. Every field has a `type`. Most fields also have a `name` and store data ("data fields"); a few are layout-only ("presentational fields").

## Data fields vs. presentational fields

**Data fields** (require a `name`, stored in the database, appear in API responses):
Array, Blocks, Checkbox, Code, Date, Email, Group (named), JSON, Number, Point, Radio, Relationship, Rich Text, Select, Tabs (named tab), Text, Textarea, Upload.

**Presentational fields** (no `name`, no database storage, affect the Admin Panel only):
- **Row** — lay fields out horizontally.
- **Collapsible** — group fields under a collapsible header.
- **Tabs (unnamed tab)** — group fields into tabs without nesting data.
- **Group (unnamed)** — visually group fields without nesting data (a group with `label` but no `name`).
- **UI** — inject custom React components into the Admin Panel.

**Virtual fields** — computed, not persisted. The `join` field is read-only/computed. Any field can be made virtual with the `virtual` property (`true` to disable DB storage, or a string path like `'author.name'` to resolve through a relationship).

---

## Shared field options (common to all fields)

Almost every **data field** supports the options below. Presentational fields support only a subset (typically `type`, `fields`/`tabs`/`blocks`, `admin`, `custom` — see each section).

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `type` | string | — | **Required.** The field type (`'text'`, `'array'`, etc.). |
| `name` | string | — | **Required for data fields.** Database key / API response key. Follow JS identifier rules; no hyphens (breaks GraphQL), no leading digits. |
| `label` | string \| Record<locale,string> \| false | derived from `name` | Admin Panel label; localizable object; `false` to hide. |
| `required` | boolean | `false` | Require a value. |
| `unique` | boolean | `false` | Enforce a database-level unique index (per collection). |
| `index` | boolean | `false` | Build a database index for faster queries / sorting / filtering. |
| `defaultValue` | static \| function | — | Pre-fills the field. Function receives `{ user, locale, req }`. |
| `localized` | boolean | `false` | Store a separate value per locale (requires localization enabled in base config). |
| `access` | object | — | Field-level access control: `{ create, read, update }` functions. |
| `hooks` | object | — | Field-level hooks: `beforeValidate`, `beforeChange`, `afterChange`, `afterRead`, `beforeDuplicate`. |
| `validate` | function | type default | Custom validation; return `true` or an error string. Replaces the default validator (reuse via `import { text } from 'payload/shared'`). |
| `virtual` | boolean \| string | `false` | `true` disables DB storage (compute via hooks); a string path links through a relationship (e.g. `'author.name'`). |
| `hidden` | boolean | `false` | Omit from all API responses and Admin Panel (still saved to DB). |
| `saveToJWT` | boolean | `false` | Include in the user JWT (top-level fields in auth-enabled collections). |
| `custom` | object | — | Arbitrary extension data for plugins/your own use. |
| `typescriptSchema` | JSON schema[] | — | Override generated TypeScript types with a JSON schema. |
| `interfaceName` | string | — | (Array/Blocks/Group/Radio/Select/named Tab) Generate a reusable TS interface + GraphQL type. |
| `dbName` / `enumName` | string | — | SQL adapter: custom table/enum names. |

### `admin` options (common)

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `condition` | function | — | Show/hide based on form state. Signature `(data, siblingData, { blockData, path, user, operation }) => boolean`. |
| `description` | string \| function \| component | — | Helper text. Function receives `{ t }` (runs server-side); use a Description Component for live updates. |
| `position` | `'sidebar'` \| undefined | main | Place the field in the sidebar instead of the main column. |
| `width` | string | — | CSS width (used inside `row` fields to size columns, e.g. `'50%'`). |
| `style` | object | — | Inline CSS for the field root element. |
| `className` | string | — | CSS class on the field root. |
| `readOnly` | boolean | `false` | Disable editing in the Admin Panel only (does NOT affect the API). |
| `disabled` | boolean | `false` | Completely omit the field from the Admin Panel. |
| `hidden` | boolean | `false` | Render as a hidden input (submits but invisible). |
| `disableBulkEdit` | boolean | `false`* | Exclude from bulk edit (*defaults to `true` for UI fields). |
| `disableListColumn` | boolean | `false` | Exclude from the list-view column selector. |
| `disableListFilter` | boolean | `false` | Exclude from list-view filter options. |
| `disableGroupBy` | boolean | `false` | Exclude from list-view groupBy. |
| `components` | object | — | Swap `Field`, `Cell`, `Filter`, `Label`, `Error`, `Diff`, `Description`, `beforeInput[]`, `afterInput[]`. |

### Validation function signature

```ts
validate: (value, ctx) => true | string

// ctx:
// { data, siblingData, operation, path, id, req, event }
// event is 'onChange' | 'submit' — gate expensive checks:
validate: (val, { event }) => {
  if (event === 'onChange') return true
  return someExpensiveCheck(val)
}

// localized error messages via req.t:
validate: (value, { req: { t } }) => Boolean(value) || t('validation:required')
```

### Default value function & virtual fields

```ts
defaultValue: ({ user, locale, req }) => `${translation[locale]} ${user.name}`
```

```ts
// virtual: true — compute with a hook
{
  name: 'fullName',
  type: 'text',
  virtual: true,
  hooks: { afterRead: [({ siblingData }) => `${siblingData.firstName} ${siblingData.lastName}`] },
}

// virtual as a relationship path
{ name: 'authorName', type: 'text', virtual: 'author.name' }
```

### Custom components

```ts
admin: {
  components: {
    Field: '/path/to/MyFieldComponent',
    Cell: '/path/to/MyCustomCell',
    Filter: '/path/to/MyCustomFilter',
    Label: '/path/to/MyCustomLabel',
    Error: '/path/to/MyCustomError',
    Description: '/path/to/MyCustomDescription',
    beforeInput: ['/path/to/Before'],
    afterInput: ['/path/to/After'],
  },
}
```

Every typed field exports Server/Client Field and Label component types (e.g. `TextFieldServerComponent`, `TextFieldClientComponent`, `TextFieldLabelServerComponent`, `TextFieldLabelClientComponent`) and a matching base component from `@payloadcms/ui` (e.g. `TextField`, `FieldLabel`). The pattern is identical across field types:

```ts
// Server field component
import { TextField } from '@payloadcms/ui'
import type { TextFieldServerComponent } from 'payload'

export const CustomTextFieldServer: TextFieldServerComponent = ({
  clientField, path, schemaPath, permissions,
}) => <TextField field={clientField} path={path} schemaPath={schemaPath} permissions={permissions} />

// Client field component
'use client'
import { TextField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

export const CustomTextFieldClient: TextFieldClientComponent = (props) => <TextField {...props} />
```

### Reserved / gotcha field names

Avoid `__v`, `salt`, `hash`, `file`, and `status` (the last reserved by Postgres + drafts). Hyphens break GraphQL; leading digits are invalid.

---

## Array

Data field. Repeatable set of subfields; rows store an array of objects. Nests infinitely.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `fields` * | Field[] | Subfields rendered per row. |
| `minRows` / `maxRows` | number | Row-count validation. |
| `labels` | `{ singular, plural }` | Customize row labels in Admin. |
| `interfaceName` | string | Reusable TS interface + GraphQL type. |
| `dbName` | string | Custom SQL table name. |
| Plus all shared options (`label`, `required`, `localized`, `defaultValue`, `validate`, `hooks`, `access`, `hidden`, `saveToJWT`, `custom`, `typescriptSchema`, `virtual`). |

**Admin:** `initCollapsed` (boolean), `components.RowLabel`, `isSortable` (set `false` to disable drag-reordering).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'slider',
      type: 'array',
      label: 'Image Slider',
      minRows: 2,
      maxRows: 10,
      interfaceName: 'CardSlider',
      labels: { singular: 'Slide', plural: 'Slides' },
      fields: [
        { name: 'title', type: 'text' },
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        { name: 'caption', type: 'text' },
      ],
    },
  ],
}
```

Custom row label component:

```ts
'use client'
import { useRowLabel } from '@payloadcms/ui'

export const ArrayRowLabel = () => {
  const { data, rowNumber } = useRowLabel<{ title?: string }>()
  const customLabel = `${data.title || 'Slide'} ${String(rowNumber).padStart(2, '0')}`
  return <div>Custom Label: {customLabel}</div>
}
```

**Gotchas:** `unique: true` on a field *inside* an array creates a collection-wide unique index, NOT per-document uniqueness — use a custom `validate` on the array itself for that. On MongoDB, documents lacking the array can collide on `null`.

---

## Blocks

Data field. Stores an ordered array of "blocks", each chosen from a configured set of block types. Each saved row carries a `blockType` (= block `slug`) and optional `blockName`.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `blocks` * | Block[] | Allowed block configs. |
| `blockReferences` | string[] | Reference shared blocks defined at config root (isolated — cannot be extended per-collection). |
| `minRows` / `maxRows` | number | Row-count validation. |
| `labels` | `{ singular, plural }` | Customize block row labels. |
| `filterOptions` | function | Dynamically restrict which blocks are allowed. |
| Plus shared options (`label`, `required`, `unique`, `localized`, `defaultValue`, `validate`, `hooks`, `access`, `hidden`, `saveToJWT`, `custom`, `typescriptSchema`, `virtual`). |

**Admin:** `initCollapsed`, `isSortable`.

**Per-block (`Block`) options:** `slug` * (the `blockType` value), `fields` *, `labels`, `interfaceName`, `dbName`, `custom`, `graphQL.singularName`. **Block admin:** `components.Block`, `components.Label`, `disableBlockName`, `group`, `images.icon` (20×20, SVG recommended), `images.thumbnail` (3:2 aspect).

```ts
import type { Block, CollectionConfig } from 'payload'

const QuoteBlock: Block = {
  slug: 'Quote', // required — becomes blockType
  imageURL: 'https://google.com/path/to/image.jpg',
  imageAltText: 'A nice thumbnail image to show what this block looks like',
  interfaceName: 'QuoteBlock', // optional
  fields: [
    { name: 'quoteHeader', type: 'text', required: true },
    { name: 'quoteText', type: 'text' },
  ],
}

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'layout', // required
      type: 'blocks', // required
      minRows: 1,
      maxRows: 20,
      blocks: [QuoteBlock], // required
    },
  ],
}
```

Shared block references (define once, reuse in fields and Lexical):

```ts
import { buildConfig } from 'payload'
import { lexicalEditor, BlocksFeature } from '@payloadcms/richtext-lexical'

const config = buildConfig({
  blocks: [{ slug: 'TextBlock', fields: [{ name: 'text', type: 'text' }] }],
  collections: [
    {
      slug: 'collection1',
      fields: [{ name: 'content', type: 'blocks', blockReferences: ['TextBlock'], blocks: [] }],
    },
    {
      slug: 'collection2',
      fields: [
        {
          name: 'editor',
          type: 'richText',
          editor: lexicalEditor({ features: [BlocksFeature({ blocks: ['TextBlock'] })] }),
        },
      ],
    },
  ],
})
```

Conditional blocks via `filterOptions`:

```ts
{
  name: 'blocksWithDynamicFilterOptions',
  type: 'blocks',
  filterOptions: ({ siblingData }) =>
    siblingData?.enabledBlocks?.length ? [siblingData.enabledBlocks] : true,
  blocks: [
    { slug: 'block1', fields: [{ type: 'text', name: 'block1Text' }] },
    { slug: 'block2', fields: [{ type: 'text', name: 'block2Text' }] },
    { slug: 'block3', fields: [{ type: 'text', name: 'block3Text' }] },
  ],
}
```

**Gotchas:** same `unique`-inside-block caveat as Array. Copy/paste regenerates all block + nested array IDs (stored in `localStorage` `_payloadClipboard`, same-origin only). "Paste Fields" on a single block replaces ALL blocks; use "Paste Row" to append. If a saved block is later disallowed by `filterOptions`, saving errors.

---

## Checkbox

Data field. Stores a boolean.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `defaultValue` | boolean | **Defaults to `false` when the field is `required`.** |
| Plus shared options (`label`, `required`, `index`, `validate`, `localized`, `hooks`, `access`, `hidden`, `saveToJWT`, `custom`, `typescriptSchema`, `virtual`). |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'enableCoolStuff', // required
      type: 'checkbox', // required
      label: 'Click me to see fanciness',
      defaultValue: false,
    },
  ],
}
```

---

## Code

Data field. Stores a **string** with a Monaco-powered editor (syntax highlighting).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `minLength` / `maxLength` | number | Character-length validation. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `language` (Monaco language id, e.g. `'javascript'`), `editorOptions` (Monaco config).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'trackingCode', // required
      type: 'code', // required
      required: true,
      admin: { language: 'javascript' },
    },
  ],
}
```

**Gotcha:** stores a string. For raw JSON objects use the JSON field instead.

---

## JSON

Data field. Stores a raw JSON object (not a string), with a Monaco editor and optional JSON Schema validation.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `jsonSchema` | object | `{ uri, fileMatch, schema? }` — validates the value and drives editor typeahead. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `editorOptions` (Monaco config).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'customerJSON', // required
      type: 'json', // required
      jsonSchema: {
        uri: 'a://b/foo.json', // required
        fileMatch: ['a://b/foo.json'], // required
        schema: {
          type: 'object',
          properties: { foo: { enum: ['bar', 'foobar'] } },
        },
      },
    },
  ],
}
// {"foo": "bar"} ok; {"foo": "not-bar"} throws
```

A remote schema can omit the inline `schema` and just supply a `uri`/`fileMatch` URL, but inlining is recommended for consistency.

---

## Collapsible

**Presentational field** (no `name`). Groups fields under a collapsible header in the Admin Panel.

| Option | Type | Description |
|--------|------|-------------|
| `label` * | string \| function \| component | Header content. Function/component receives `({ data, path })`. |
| `fields` * | Field[] | Nested fields. |
| `admin` | object | `initCollapsed` (boolean) + standard admin options. |
| `custom` | object | Plugin extension data. |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      label: ({ data }) => data?.title || 'Untitled',
      type: 'collapsible', // required
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'someTextField', type: 'text', required: true },
      ],
    },
  ],
}
```

---

## Date

Data field. Stores an ISO datetime (`YYYY-MM-DDTHH:mm:ss.SSSZ`, UTC) using react-datepicker.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `timezone` | `true` \| object | Enable a timezone selector. Object supports `defaultTimezone`, `supportedTimezones`, `override`. |
| `index` | boolean | Index. |
| Plus shared options. |

**Admin:** `placeholder`; `date.displayFormat` (unicode format), `date.pickerAppearance` (`'dayOnly'` default \| `'dayAndTime'` \| `'timeOnly'` \| `'monthOnly'`), `date.monthsToShow` (1, max 2), `date.minDate`, `date.maxDate`, `date.minTime`, `date.maxTime`, `date.timeIntervals` (30 default), `date.timeFormat` (`'h:mm aa'` default), `date.overrides` (react-datepicker props).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'dateOnly',
      type: 'date',
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyy' } },
    },
    {
      name: 'timeOnly',
      type: 'date',
      admin: { date: { pickerAppearance: 'timeOnly', displayFormat: 'h:mm:ss a' } },
    },
    {
      name: 'monthOnly',
      type: 'date',
      admin: { date: { pickerAppearance: 'monthOnly', displayFormat: 'MMMM yyyy' } },
    },
  ],
}
```

Timezone support:

```ts
{ name: 'date', type: 'date', timezone: true }

{
  name: 'date',
  type: 'date',
  timezone: {
    defaultTimezone: 'America/New_York',
    supportedTimezones: [
      { label: 'New York', value: 'America/New_York' },
      { label: 'London', value: 'Europe/London' },
    ],
  },
}
```

**Gotchas:** always stored UTC — convert on the frontend. `displayFormat`/`pickerAppearance` are UI-only. Dates without a time normalize to 12:00 in the selected timezone. Custom UTC offsets (e.g. `'+05:30'`) are fixed and ignore DST — prefer IANA names. The timezone selection is stored in a companion column with a `_tz` suffix (e.g. `date_tz`); GraphQL offset enums get a `_TZOFFSET_` prefix.

---

## Email

Data field. Stores a string validated as an email address.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `placeholder`, `autoComplete`.

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'contact', // required
      type: 'email', // required
      label: 'Contact Email Address',
      required: true,
    },
  ],
}
```

---

## Group

Data field **when named**; **presentational when unnamed** (label only). Nests fields under a common object.

| Option | Type | Description |
|--------|------|-------------|
| `name` | string | DB property name. **Omit to make the group presentational** (no nesting). |
| `fields` * | Field[] | Nested fields. |
| `label` | string \| object | Heading + GraphQL type name; defaults to `name`. On an unnamed group, `label` is the section title. |
| `interfaceName` | string | Reusable TS interface + GraphQL type. |
| `localized` | boolean | Creates a separate localized copy of all data within the group. |
| Plus shared options (no `required` listed). |

**Admin:** `hideGutter` (hide the vertical gutter line).

Named group:

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'pageMeta',
      type: 'group', // required
      interfaceName: 'Meta', // optional
      fields: [
        { name: 'title', type: 'text', required: true, minLength: 20, maxLength: 100 },
        { name: 'description', type: 'textarea', required: true, minLength: 40, maxLength: 160 },
      ],
    },
  ],
}
```

Presentational group (label, no `name` — data is NOT nested):

```ts
{
  label: 'Page meta',
  type: 'group', // required
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
  ],
}
```

---

## Number

Data field. Stores a number, or an ordered array of numbers with `hasMany`.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `min` / `max` | number | Value bounds (used by default validation). |
| `hasMany` | boolean | Store an ordered array of numbers. |
| `minRows` / `maxRows` | number | Array length bounds (with `hasMany`). |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `step` (increment for browser controls), `placeholder`, `autoComplete`.

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'age', // required
      type: 'number', // required
      required: true,
      admin: { step: 1 },
    },
  ],
}
```

---

## Point

Data field. Stores a GeoJSON-style `[longitude, latitude]` pair (longitude first).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `index` | boolean | Defaults to a `2dsphere` index; set `false` to disable. |
| `unique` | boolean | Unique index. |
| Plus shared options. |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    { name: 'location', type: 'point', label: 'Location' },
  ],
}
```

Geospatial query:

```ts
const polygon: Point[] = [
  [9.0, 19.0], [9.0, 21.0], [11.0, 21.0], [11.0, 19.0], [9.0, 19.0],
]

payload.find({
  collection: 'points',
  where: { point: { within: { type: 'Polygon', coordinates: [polygon] } } },
})
// `intersects` works the same way
```

**Gotcha:** NOT supported in SQLite.

---

## Radio

Data field. Single choice from a fixed list (stored as a string).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `options` * | (string \| `{ label, value }`)[] | Available options. |
| `defaultValue` | string | Must exist within `options`. |
| `enumName` | string | Custom SQL/Postgres enum name. |
| `interfaceName` | string | Reusable TS interface + GraphQL type. |
| Plus shared options. |

**Admin:** `layout` (`'horizontal'` default \| `'vertical'`).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'color', // required
      type: 'radio', // required
      options: [
        { label: 'Mint', value: 'mint' },
        { label: 'Dark Gray', value: 'dark_gray' },
      ],
      defaultValue: 'mint',
      admin: { layout: 'horizontal' },
    },
  ],
}
```

**Gotcha:** option values must be strings without hyphens/special characters (GraphQL enums); underscores are allowed.

---

## Relationship

Data field. References documents in one or more other collections. One-directional (use Join for the read-side counterpart).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `relationTo` * | string \| string[] | Target collection slug(s). Array = polymorphic. |
| `hasMany` | boolean | Allow multiple relations. |
| `minRows` / `maxRows` | number | Count bounds (with `hasMany`). |
| `maxDepth` | number | Cap auto-population depth for this field. |
| `filterOptions` | object \| function | Constrain selectable + valid documents. |
| `graphQL` | object | Custom GraphQL config. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `isSortable` (requires `hasMany`), `allowCreate`, `allowEdit`, `sortOptions` (string or per-collection object), `placeholder`, `appearance` (`'select'` default \| `'drawer'`).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'purchase',
      type: 'relationship',
      relationTo: ['products', 'services'],
      filterOptions: ({ relationTo, siblingData }) => {
        if (relationTo === 'products') return { stock: { greater_than: siblingData.quantity } }
        if (relationTo === 'services') return { isAvailable: { equals: true } }
      },
    },
  ],
}
```

Saved data shapes:

```ts
// has one (non-polymorphic)
{ "owner": "6031ac9e1289176380734024" }
// has one (polymorphic)
{ "owner": { "relationTo": "organizations", "value": "6031ac9e..." } }
// has many (non-polymorphic)
{ "owners": ["6031ac9e...", "602c3c32..."] }
// has many (polymorphic)
{ "owners": [
  { "relationTo": "users", "value": "6031ac9e..." },
  { "relationTo": "organizations", "value": "602c3c32..." }
] }
```

**Gotchas:** API auto-populates related docs by `depth`. You cannot query a field *inside* a polymorphic relationship (only `id`). If you supply both `filterOptions` and a custom `validate`, `filterOptions` is NOT enforced unless you also call the default relationship validator from `payload/shared` inside your `validate`.

---

## Join

**Virtual / read-only** field. Surfaces documents that point back at the current document via a relationship/upload field elsewhere (the single source of truth). Adds no query overhead until joins are requested at depth ≥ 1.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | Property name when read. |
| `collection` * | string \| string[] | Collection(s) holding the relationship. |
| `on` * | string | Name of the relationship/upload field on the joined collection (dot notation for nested, e.g. `'myGroup.relationName'`). |
| `where` | object | Filter joined docs; merged with request `where`. |
| `orderable` | boolean | Drag-and-drop ordering via fractional indexing. |
| `maxDepth` | number (default 1) | Population depth. |
| `defaultLimit` | number (0 = all) | Default number returned. |
| `defaultSort` | string | Default sort field. |
| `graphQL` | object | Custom GraphQL config. |
| Plus `label`, `hooks`, `access`, `admin`, `custom`, `typescriptSchema`. |

**Admin:** `defaultColumns`, `allowCreate`, `components.Label`, `disableRowTypes`.

```ts
import type { Field } from 'payload'

// read side
export const MyJoinField: Field = {
  name: 'relatedPosts',
  type: 'join',
  collection: 'posts',
  on: 'category',
}

// the relationship that powers it, defined on the `posts` collection
export const MyRelationshipField: Field = {
  name: 'category',
  type: 'relationship',
  relationTo: 'categories',
}
```

Querying joins:

```ts
const result = await payload.find({
  collection: 'categories',
  where: { title: { equals: 'My Category' } },
  joins: {
    relatedPosts: { limit: 5, where: { title: { equals: 'My Post' } }, sort: 'title' },
  },
})
```

**Gotchas:** NOT supported in DocumentDB / Azure Cosmos DB (relies on MongoDB aggregations). Where-queries on joined documents are limited for array collections and unsupported for fields inside arrays/blocks.

---

## Rich Text

Data field. Stores content as JSON (convertible to HTML or any format). Configured via a pluggable `editor` (Lexical by default).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `editor` | object | Override/customize the rich text editor (e.g. `lexicalEditor({ features: [...] })`). |
| Plus shared options. |

```ts
import type { Field } from 'payload'

export const MyRichTextField: Field = {
  name: 'content',
  type: 'richText',
  // editor: lexicalEditor({ features: [...] }),
}
```

**Note:** editor configuration (features, toolbars, converters) lives under the rich text editor docs, not on this page. Content is JSON, not HTML.

---

## Row

**Presentational field** (no `name`). Arranges child fields horizontally. Use child `admin.width` for sizing.

| Option | Type | Description |
|--------|------|-------------|
| `fields` * | Field[] | Fields laid out in the row. |
| `admin` | object | Admin config — **excludes** `description`, `readOnly`, `hidden`. |
| `custom` | object | Plugin extension data. |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      type: 'row', // required
      fields: [
        { name: 'label', type: 'text', required: true, admin: { width: '50%' } },
        { name: 'value', type: 'text', required: true, admin: { width: '50%' } },
      ],
    },
  ],
}
```

---

## Select

Data field. Choice(s) from a fixed list; single string or array with `hasMany`.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `options` * | (string \| `{ label, value }`)[] | Available options. |
| `hasMany` | boolean | Allow multiple selections (stored as array). |
| `filterOptions` | function | Returns the **array of options** to allow (not a query constraint). |
| `enumName` | string | Custom SQL enum name. |
| `dbName` | string | Custom SQL table name (when `hasMany`). |
| `interfaceName` | string | Reusable TS interface + GraphQL type. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `isClearable`, `isSortable` (requires `hasMany`), `placeholder`.

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'selectedFeatures', // required
      type: 'select', // required
      hasMany: true,
      admin: { isClearable: true, isSortable: true },
      options: [
        { label: 'Metallic Paint', value: 'metallic_paint' },
        { label: 'Alloy Wheels', value: 'alloy_wheels' },
        { label: 'Carbon Fiber Dashboard', value: 'carbon_fiber_dashboard' },
      ],
    },
  ],
}
```

`filterOptions` (note: returns options, not a query):

```ts
filterOptions: ({ options, data }) =>
  data.disallowOption1
    ? options.filter((option) => (typeof option === 'string' ? option : option.value) !== 'one')
    : options,
```

**Gotcha:** option values must be strings without hyphens/special characters (GraphQL enums); underscores OK.

---

## Tabs

**Presentational** overall, **but a named tab stores its fields under an object**. Renders fields across tabbed sections.

| Tabs option | Type | Description |
|-------------|------|-------------|
| `tabs` * | Tab[] | The tabs. |
| `admin`, `custom` | object | Standard. |

| Per-tab option | Type | Description |
|----------------|------|-------------|
| `name` | string | If present, nests the tab's fields under this object key (named tab = data field). |
| `label` | string \| object | Tab label. Required when `name` is undefined. |
| `fields` * | Field[] | Tab contents. |
| `description` | string | Rendered inside the tab. |
| `interfaceName` | string | Reusable interface (requires `name`). |
| `virtual` | boolean \| string | Disable DB / link relationship. |
| `admin` | object | Supports `condition` and `description`. |
| `id` | string | Needed for `admin.condition` on an unnamed tab (auto-generated otherwise). |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      type: 'tabs', // required
      tabs: [
        {
          label: 'Tab One Label', // required (unnamed → presentational)
          description: 'This will appear within the tab above the fields.',
          fields: [{ name: 'someTextField', type: 'text', required: true }],
        },
        {
          name: 'tabTwo', // named → nests data
          label: 'Tab Two Label',
          interfaceName: 'TabTwo', // optional (requires name)
          fields: [{ name: 'numberField', type: 'number', required: true }], // tabTwo.numberField
        },
      ],
    },
  ],
}
```

Conditional tab:

```ts
{
  type: 'tabs',
  tabs: [
    { label: 'Always Visible', fields: [{ name: 'showExtraTab', type: 'checkbox' }] },
    {
      label: 'Conditional Tab',
      admin: { condition: (data) => !!data.showExtraTab },
      fields: [{ name: 'extraField', type: 'text' }],
    },
  ],
}
```

**Gotchas:** unnamed tabs do not nest data. When a tab's `condition` is false the whole tab hides; if the active tab hides, Payload auto-switches to the next visible one.

---

## Text

Data field. Single-line string; or ordered array with `hasMany`.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `minLength` / `maxLength` | number | Character-length validation. |
| `hasMany` | boolean | Ordered array of strings. |
| `minRows` / `maxRows` | number | Array bounds (with `hasMany`). |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `placeholder`, `autoComplete`, `rtl` (force right-to-left).

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    { name: 'pageTitle', type: 'text', required: true },
  ],
}
```

**`slugField` helper (experimental — may change/be removed):** options include `name` (default `'slug'`), `useAsSlug` (default `'title'`), `checkboxName` (default `'generateSlug'`), `disableUnique`, `localized` (default `false`), `position`, `required` (default `true`), `slugify` (custom function receiving `{ valueToSlugify, data, req }`), `overrides`.

```ts
import { slugField } from 'payload'
import slugify from 'slugify'

// fields: [ ..., slugField() ]
slugField({
  slugify: ({ valueToSlugify }) => slugify(valueToSlugify, { /* options */ }),
})
```

---

## Textarea

Data field. Multi-line string. Nearly identical to Text.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `minLength` / `maxLength` | number | Character-length validation. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

**Admin:** `placeholder`, `autoComplete`, `rows` (default `2`), `rtl`.

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    { name: 'metaDescription', type: 'textarea', required: true },
  ],
}
```

---

## UI

**Presentational field.** No data effect — injects custom React components into the Admin Panel.

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | Unique identifier (no DB storage). |
| `label` | string | Human-readable label. |
| `admin.components.Field` * | path | Component rendered in the Edit View. |
| `admin.components.Cell` | path | Component rendered as a List-view cell. |
| `admin.disableListColumn` | boolean | Hide from the list column selector. |
| `custom` | object | Plugin extension data. |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'myCustomUIField', // required
      type: 'ui', // required
      admin: {
        components: {
          Field: '/path/to/MyCustomUIField',
          Cell: '/path/to/MyCustomUICell',
        },
      },
    },
  ],
}
```

**Note:** `disableBulkEdit` defaults to `true` for UI fields.

---

## Upload

Data field. References documents in an upload-enabled collection (single or polymorphic).

| Option | Type | Description |
|--------|------|-------------|
| `name` * | string | DB property name. |
| `relationTo` * | string \| string[] | Upload-enabled collection slug(s). Array = polymorphic. |
| `hasMany` | boolean | Allow multiple uploads. |
| `minRows` / `maxRows` | number | Count bounds (with `hasMany`). |
| `maxDepth` | number | Population depth cap. |
| `filterOptions` | object \| function | Constrain selectable uploads. Function args: `{ relationTo, data, siblingData, id, user, req }`. |
| `displayPreview` | boolean | Show a file preview. |
| `graphQL` | object | Custom GraphQL config. |
| `unique`, `index` | boolean | Index / unique index. |
| Plus shared options. |

```ts
import type { CollectionConfig } from 'payload'

export const ExampleCollection: CollectionConfig = {
  slug: 'example-collection',
  fields: [
    {
      name: 'backgroundImage', // required
      type: 'upload', // required
      relationTo: 'media', // required
      required: true,
    },
  ],
}
```

`filterOptions` (object form) and polymorphic:

```ts
{ name: 'image', type: 'upload', relationTo: 'media', filterOptions: { mimeType: { contains: 'image' } } }

{ name: 'media', type: 'upload', relationTo: ['images', 'documents', 'videos'], hasMany: true }
```

**Gotchas:** requires an upload-enabled collection to exist first. As with relationship, if both `filterOptions` and a custom `validate` are set, `filterOptions` is NOT enforced unless you call the default upload validator from `payload/shared` inside your `validate`. Use a `join` field on the upload collection to see where files are used (bi-directional).
