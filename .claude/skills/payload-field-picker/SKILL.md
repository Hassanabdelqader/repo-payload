---
name: payload-field-picker
description: Choose the right Payload field type for a content requirement and recall its key options. Use when deciding how to model a piece of content as a field, when unsure which Payload field type fits (e.g. repeating items, flexible layouts, references between documents, files, rich text), or when you need a quick field-type cheat sheet.
---

# Pick the right Payload field type

Full per-field reference with options + examples: [`docs/payload/05-fields.md`](../../../docs/payload/05-fields.md).

## Decision guide

| You need to store… | Use field type | Notes |
|---|---|---|
| Short text / title / slug | `text` | `unique`, `index`, `minLength`/`maxLength` |
| Long plain text | `textarea` | |
| Formatted body content | `richText` | Lexical editor; stored as JSON node tree |
| Number / price / quantity | `number` | `min`, `max`, `hasMany` for arrays of numbers |
| True/false | `checkbox` | defaults to `false` when `required` |
| One choice from a fixed set | `select` or `radio` | option values can't contain hyphens |
| Many choices from a set | `select` + `hasMany: true` | |
| A date / datetime | `date` | stored UTC; `admin.date` controls picker |
| Email address | `email` | |
| Code / JSON blob | `code` (string) / `json` (object) | |
| Geographic point | `point` | **not supported on SQLite** |
| A reference to other document(s) | `relationship` | `relationTo`, `hasMany`, `filterOptions` |
| A file / image | `upload` | points at an upload-enabled collection |
| Reverse relationship (read-only) | `join` | computed from a relationship on another collection |
| Repeating list of the same shape | `array` | each row has the same sub-fields |
| Flexible mix of content blocks | `blocks` | page-builder style; each block has its own fields |
| Group of related sub-fields | `group` | named = nests data; unnamed = visual only |
| Tabbed field layout | `tabs` | named tabs nest data; unnamed tabs are visual |
| Visual row / collapsible / custom UI | `row` / `collapsible` / `ui` | **presentational, store no data** |

## Common options on (almost) every field

`name`, `label`, `required`, `unique`, `index`, `defaultValue`, `localized`,
`access` (`create`/`read`/`update`), `hooks`, `validate`, `virtual`, and
`admin` (`condition`, `description`, `position`, `width`, `readOnly`, `components`).

## Quick rules of thumb

- **Repeating, uniform** → `array`. **Repeating, varied layouts** → `blocks`.
- **Reference between documents** → `relationship` (use `join` for the reverse, read-only side).
- **Files/images** → `upload` (the target collection must have `upload: true`; see `15-uploads.md`).
- **`unique` inside an `array`/`blocks`** is a collection-wide index, not per-row.
- Need conditional visibility? Use `admin.condition: (data, siblingData) => boolean`.
- Need a value that isn't stored? Use `virtual: true` (+ a hook) or a `ui` field.

For exact options and a code example per type, open `docs/payload/05-fields.md`.
