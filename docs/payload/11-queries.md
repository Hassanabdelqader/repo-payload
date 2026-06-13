> Source: https://payloadcms.com/docs/queries/overview, https://payloadcms.com/docs/queries/sort, https://payloadcms.com/docs/queries/depth, https://payloadcms.com/docs/queries/select, https://payloadcms.com/docs/queries/pagination — Payload CMS v3 (@payloadcms/*, Next.js-native). Fetched 2026-06-13.

# Payload v3 Queries: where, sort, depth, select, pagination

These controls apply uniformly across the Local API, REST API, and GraphQL. In the Local API they are arguments to `find`/`count`/etc.; in REST they are query-string params (serialize with `qs-esm`); in GraphQL they are operation arguments.

---

## 1. The `where` query

A `where` is an object keyed by field name, each mapping to an `{ operator: value }` pair.

```typescript
import type { Where } from 'payload'

const query: Where = {
  color: { equals: 'blue' },
}
```

### Operators

| Operator | Purpose / behavior |
|----------|--------------------|
| `equals` | Exact value match |
| `not_equals` | Excludes exact matches |
| `greater_than` | Numeric / date fields only |
| `greater_than_equal` | Numeric / date fields only |
| `less_than` | Numeric / date fields only |
| `less_than_equal` | Numeric / date fields only |
| `like` | Case-insensitive substring; if multi-word, **all** words must be present |
| `contains` | Case-insensitive value presence |
| `in` | Value is found in a comma-delimited list of values |
| `not_in` | Value is **not** in a comma-delimited list |
| `all` | Field contains **all** values in the list (**MongoDB only**) |
| `exists` | Boolean — document has (or lacks) the field |
| `near` | Distance query for Point (geo) fields |
| `within` | GeoJSON area containment for Point fields |
| `intersects` | GeoJSON area intersection for Point fields |

> The docs do not document `isnull`/`not_null` operators — use `exists` for presence checks.

### AND / OR nesting

Combine conditions with `and` and `or` arrays. They can be nested arbitrarily.

```typescript
const query: Where = {
  or: [
    { color: { equals: 'mint' } },
    {
      and: [
        { color: { equals: 'white' } },
        { featured: { equals: false } },
      ],
    },
  ],
}
// → (color = mint) OR (color = white AND featured = false)
```

### Nested / relationship fields

Use dot notation:

```typescript
const query: Where = {
  'artists.featured': { exists: true },
}
```

### Use across APIs

**Local API:**

```typescript
const posts = await payload.find({
  collection: 'posts',
  where: { color: { equals: 'mint' } },
})
```

**GraphQL:**

```graphql
query {
  Posts(where: { color: { equals: mint } }) {
    docs { color }
    totalDocs
  }
}
```

**REST API** — serialize with `qs-esm`:

```typescript
import { stringify } from 'qs-esm'

const query: Where = { color: { equals: 'mint' } }
const stringified = stringify({ where: query }, { addQueryPrefix: true })
// → ?where[color][equals]=mint

const response = await fetch(`http://localhost:3000/api/posts${stringified}`)
```

Raw REST bracket form: `?where[field][operator]=value`.

### Gotchas

- Add `index: true` to fields that are frequently queried/sorted — large performance win. "Build Indexes for fields that are often queried or sorted by."
- Control `depth` to avoid populating documents you do not need (see §3).
- For unique-field lookups, combine `limit: 1` with `pagination: false`.
- Use `select` to return only required fields — reduces payload and skips field hook processing (see §4).

---

## 2. Sorting (`sort`)

Default order is ascending; prefix a field with `-` for descending.

**Single field — Local API:**

```javascript
const posts = await payload.find({ collection: 'posts', sort: '-createdAt' })
```

**REST:** `fetch('https://localhost:3000/api/posts?sort=-createdAt')`

**GraphQL:**

```graphql
query {
  Posts(sort: "-createdAt") {
    docs { color }
  }
}
```

### Multiple fields

| API | Form |
|-----|------|
| Local API | array of strings: `sort: ['priority', '-createdAt']` |
| REST | comma-separated: `?sort=priority,-createdAt` |
| GraphQL | comma-separated string: `sort: "priority,-createdAt"` |

### Constraints / gotchas

- The sort field **cannot be a Virtual Field** unless it is linked with a relationship field. "It must be stored in the database to be searchable."
- Enable `index: true` on frequently-sorted fields for performance.

---

## 3. Depth (`depth`)

`depth` controls how many levels of relationship/upload fields are automatically populated. Documents can be infinitely nested, so depth governs DB load and response size.

- **`depth: 0`** — related fields return only the ID:

```json
{ "id": "5ae8f9bde69e394e717c8832", "title": "...", "author": "5f7dd05cd50d4005f8bcab17" }
```

- **`depth: 1+`** — related fields populate as full objects:

```json
{ "id": "5ae8f9bde69e394e717c8832", "title": "...", "author": { "id": "5f7dd05cd50d4005f8bcab17", "name": "John Doe" } }
```

**Local API:**

```javascript
const posts = await payload.find({ collection: 'posts', depth: 2 })
```

**REST:** `fetch('https://localhost:3000/api/posts?depth=2')`

**GraphQL:** `depth` is **ignored** — the **query structure** (how deeply you select nested fields) determines population.

### Configuration

- **`defaultDepth`** (root config): `defaultDepth: 1`. If unspecified, the default is **`2`**.
- **`maxDepth`** (per Relationship/Upload field): caps how deep that field can populate.

```javascript
{
  name: 'author',
  type: 'relationship',
  relationTo: 'users',
  maxDepth: 2,
}
```

### Gotcha

Deep nesting significantly hurts performance (more DB load, larger payloads). Set depth to your actual need; use `depth: 0` when you only want IDs.

---

## 4. Select (field selection)

`select` chooses exactly which fields are returned — reducing DB load and response size.

- `true` — include the field
- `false` — exclude the field
- nested object — drill into groups / arrays / blocks / relationships

### Inclusion vs. exclusion modes

You **cannot mix include and exclude at the same level**.

Inclusion mode (list what to include):

```javascript
select: {
  text: true,
  group: { number: true },
}
```

Exclusion mode (list what to exclude):

```javascript
select: {
  array: false,
  group: { number: false },
}
```

`id` is **always** returned regardless of selection — an empty `select: {}` returns only `id`.

### Nested field selection

- Groups: `group: { fieldName: true }`
- Arrays: `array: true` (selects all array fields) or drill in with a nested object
- Blocks: nested syntax
- Relationships: `relationshipField: true`

**Local API:**

```javascript
const posts = await payload.find({
  collection: 'posts',
  select: {
    text: true,
    group: { number: true },
    array: true,
  },
})
```

**REST** — bracket notation, or serialize with `qs-esm`:

```
https://localhost:3000/api/posts?select[color]=true&select[group][number]=true
```

```javascript
import { stringify } from 'qs-esm'

const select = { text: true, group: { number: true } }
const stringifiedQuery = stringify({ select }, { addQueryPrefix: true })
const response = await fetch(`http://localhost:3000/api/posts${stringifiedQuery}`)
```

### `defaultPopulate` + `populate`

**`defaultPopulate`** (collection config) — default fields returned when this collection is referenced by another doc's Relationship/Upload field. Greatly shrinks payloads.

```javascript
export const Pages = {
  slug: 'pages',
  defaultPopulate: { slug: true },
  fields: [ /* ... */ ],
}
```

> Caveat: with Uploads, if you select `url`, you must also include `filename: true` for correct URL construction.

**`populate`** (query option) — overrides `defaultPopulate` per request:

```javascript
const posts = await payload.find({
  collection: 'posts',
  populate: { pages: { text: true } },
})
```

REST: `https://localhost:3000/api/posts?populate[pages][text]=true`

### Gotchas

1. **Hooks may receive partial docs** — `beforeRead`/`afterRead` "may not receive the full `doc`" when `select` is used.
2. **`forceSelect`** (collection property) guarantees certain fields are always loaded for hooks/access control even when not selected.
3. Selecting fewer fields improves performance and reduces response size.
4. Cannot mix include and exclude at the same nesting level.

---

## 5. Pagination

Three controls, available on all APIs:

| Option | Default | Purpose |
|--------|---------|---------|
| `limit` | `10` | Documents returned per page |
| `page` | `1` | Which page to return |
| `pagination` | `true` | Set `false` to return **all** documents (no pagination) |

**Local API:**

```javascript
const posts = await payload.find({ collection: 'posts', limit: 10, page: 2 })
```

**REST:**

```javascript
fetch('https://localhost:3000/api/posts?limit=10&page=2')
  .then((res) => res.json())
  .then((data) => console.log(data))
```

### Returned shape — `PaginatedDocs`

Every paginated response (e.g. from `find`) has this shape:

| Field | Type | Meaning |
|-------|------|---------|
| `docs` | `T[]` | Documents for the current page |
| `totalDocs` | number | Total documents available |
| `limit` | number | Limit used in the query (default 10) |
| `totalPages` | number | Number of pages (based on limit) |
| `page` | number | Current page number |
| `pagingCounter` | number | Position of the first doc on this page |
| `hasPrevPage` | boolean | A previous page exists |
| `hasNextPage` | boolean | A next page exists |
| `prevPage` | number \| null | Previous page number, or `null` |
| `nextPage` | number \| null | Next page number, or `null` |

### Gotchas

- **`limit: 0`** automatically **disables pagination** (returns all docs).
- For unique-field queries, set **`limit: 1`** to reduce DB lookups.
- **`pagination: false`** returns all docs and improves performance by skipping pagination-metadata calculations.
