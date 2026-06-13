> Source: https://payloadcms.com/docs/email/overview, https://payloadcms.com/docs/typescript/overview, https://payloadcms.com/docs/typescript/generating-types (Payload CMS v3, fetched 2026-06-13)

# Payload CMS v3 — Email & TypeScript

---

# Part 1 — Email

Payload sends email through an **email adapter** set on the `email` key of `buildConfig`. Two official adapters:

| Package | Use |
| --- | --- |
| `@payloadcms/email-nodemailer` | Any Nodemailer transport — SMTP, Resend, SendGrid, etc. |
| `@payloadcms/email-resend` | Resend via REST API; lightweight — **preferred for serverless (Vercel)**. |

Every adapter requires:
- `defaultFromName` — sender name shown in delivered emails.
- `defaultFromAddress` — sender email address.

## Nodemailer adapter — SMTP via `transportOptions`

```typescript
import { buildConfig } from 'payload'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

export default buildConfig({
  email: nodemailerAdapter({
    defaultFromAddress: 'info@payloadcms.com',
    defaultFromName: 'Payload',
    transportOptions: {
      host: process.env.SMTP_HOST,
      port: 587,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    },
  }),
})
```

**Gotcha (per Nodemailer):** port `587` requires `secure: false`; port `465` requires `secure: true`.

## Nodemailer adapter — pre-built transport

```typescript
import nodemailer from 'nodemailer'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

export default buildConfig({
  email: nodemailerAdapter({
    defaultFromAddress: 'info@payloadcms.com',
    defaultFromName: 'Payload',
    transport: nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: 587,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    }),
  }),
})
```

## Development default (Ethereal)

With no options, Nodemailer falls back to `ethereal.email` for testing and logs test credentials to the console on startup:

```typescript
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

export default buildConfig({
  email: nodemailerAdapter(),
})
```

## Resend adapter (serverless-friendly)

```typescript
import { buildConfig } from 'payload'
import { resendAdapter } from '@payloadcms/email-resend'

export default buildConfig({
  email: resendAdapter({
    defaultFromAddress: 'dev@payloadcms.com',
    defaultFromName: 'Payload CMS',
    apiKey: process.env.RESEND_API_KEY || '',
  }),
})
```

## Sending email — `payload.sendEmail`

```typescript
const email = await payload.sendEmail({
  to: 'test@example.com',
  subject: 'This is a test email',
  text: 'This is my message body',
})
```

### Attachments (Nodemailer)

```typescript
await payload.sendEmail({
  to: 'user@example.com',
  subject: 'Your report',
  html: '<p>See attached.</p>',
  attachments: [
    {
      filename: 'invoice.pdf',
      path: '/var/data/invoice.pdf',
      contentType: 'application/pdf',
    },
    {
      filename: 'report.csv',
      content: Buffer.from('col1,col2\nA,B\n'),
      contentType: 'text/csv',
    },
  ],
})
```

### Attachments (Resend)

Remote URL:

```typescript
await payload.sendEmail({
  to: 'user@example.com',
  subject: 'Your invoice',
  html: '<p>Thanks! Invoice attached.</p>',
  attachments: [
    { path: 'https://example.com/invoices/1234.pdf', filename: 'invoice-1234.pdf' },
  ],
})
```

Local file (**Resend requires Base64 content**):

```typescript
import { readFile } from 'node:fs/promises'

const pdf = await readFile('/var/data/invoice.pdf')
await payload.sendEmail({
  to: 'user@example.com',
  subject: 'Your invoice',
  html: '<p>Thanks! Invoice attached.</p>',
  attachments: [
    { filename: 'invoice.pdf', content: pdf.toString('base64') },
  ],
})
```

### Attaching a Payload media-collection file

Local storage — use the file path:

```typescript
const mediaDoc = await payload.findByID({ collection: 'media', id: 'your-file-id' })

await payload.sendEmail({
  to: 'user@example.com',
  subject: 'Your document',
  html: '<p>Attached is the document you requested.</p>',
  attachments: [
    { filename: mediaDoc.filename, path: mediaDoc.url, contentType: mediaDoc.mimeType },
  ],
})
```

Cloud storage (S3 / Azure / GCS) — fetch then buffer:

```typescript
const mediaDoc = await payload.findByID({ collection: 'media', id: 'your-file-id' })
const response = await fetch(mediaDoc.url)
const buffer = Buffer.from(await response.arrayBuffer())

await payload.sendEmail({
  to: 'user@example.com',
  subject: 'Your document',
  html: '<p>Attached is the document you requested.</p>',
  attachments: [
    { filename: mediaDoc.filename, content: buffer, contentType: mediaDoc.mimeType },
  ],
})
```

## Auth emails (verify / forgot-password)

When an email adapter is configured, Payload **automatically** sends auth emails — new-user **verification** and **password-reset (forgot-password)**. These use `defaultFromName` / `defaultFromAddress` as the sender. Template customization is configured on the auth collection's `auth.verify` and `auth.forgotPassword` options (e.g. `generateEmailHTML` / `generateEmailSubject`), not on the email config itself.

## Email gotchas
- An adapter must be set on `email` or auth verification/reset emails cannot be delivered.
- Payload uses a single transporter by default; multiple providers (e.g. transactional vs. bulk) can be wired up via hooks calling separate adapters.
- For serverless, prefer the Resend adapter — the Nodemailer/SMTP path is heavier.
- Resend local attachments must be Base64; Nodemailer accepts `path`/`content` Buffers directly.

---

# Part 2 — TypeScript

Payload is written entirely in TypeScript and auto-generates interfaces describing your specific config (collections, globals, fields). Quickest start:

```bash
npx create-payload-app@latest
```

Payload exports config types (base config, collections, globals, fields), hook types (collection/global/field), and the **generated** interfaces for your CMS structure.

## Generating types — `generate:types`

```bash
payload generate:types
```

Run this whenever the config changes. Output defaults to `payload-types.ts` in the project root.

### `package.json` script with config path

Payload must be able to find your config. If it lives under `/src` (non-standard), set `PAYLOAD_CONFIG_PATH`:

```json
{
  "scripts": {
    "generate:types": "PAYLOAD_CONFIG_PATH=src/payload.config.ts payload generate:types"
  }
}
```

**Gotcha:** With a `/src` directory you *must* provide `PAYLOAD_CONFIG_PATH` or generation fails to locate the config.

## The `typescript` config option

Set under the `typescript` key in `payload.config.ts`.

### `outputFile` — custom output path

```typescript
// payload.config.ts
{
  typescript: {
    outputFile: path.resolve(__dirname, './generated-types.ts'),
  },
}
```

Defaults to `payload-types.ts` in the project root.

### `declare` — automatic module augmentation (default `true`)

```typescript
// payload.config.ts
{
  typescript: {
    declare: false, // defaults to true
  },
}
```

By default Payload appends a `declare module 'payload'` statement to the generated file so the types are inferred automatically across the app. Disable it only if the types file is consumed by projects that don't have Payload installed.

### `schema` — extend the generated JSON schema

Add custom types:

```typescript
{
  typescript: {
    schema: [
      ({ jsonSchema }) => {
        jsonSchema.definitions.Test = {
          type: 'object',
          properties: {
            title: { type: 'string' },
            content: { type: 'string' },
          },
          required: ['title', 'content'],
        }
        return jsonSchema
      },
    ],
  },
}
```

Reference an external JSON schema file via `$ref` (paths resolve relative to the working directory):

```typescript
{
  typescript: {
    schema: [
      ({ jsonSchema }) => {
        jsonSchema.definitions.MyType = { $ref: './schemas/my-type.json' }
        return jsonSchema
      },
    ],
  },
}
```

## The generated `payload-types.ts`

Generation produces interfaces for each collection/global plus an aggregate `Config` interface. Use them across the app:

```typescript
import type { Config, Post, User } from './payload-types'

// Importing individual collection types directly
const formatPost = (post: Post): string => post.title
```

## `GeneratedTypes` / `declare module` pattern

When `declare: true` (default), Payload injects this automatically. If you set `declare: false`, add it manually so `payload` APIs (e.g. `payload.find`, collection slugs, results) become fully typed:

```typescript
import { Config } from './payload-types'

declare module 'payload' {
  export interface GeneratedTypes extends Config {}
}
```

This merges your generated `Config` into Payload's `GeneratedTypes` interface, giving end-to-end inference of collection slugs and document shapes.

## Reusable field interfaces — `interfaceName`

For `array`, `block`, `group`, and `tab` fields, `interfaceName` promotes the field type to a standalone, reusable top-level interface:

```typescript
{
  type: 'group',
  name: 'meta',
  interfaceName: 'SharedMeta',
  fields: [
    { name: 'title', type: 'text' },
    { name: 'description', type: 'text' },
  ],
}
```

**Gotcha:** Top-level interface names can collide — scope names (e.g. `MetaGroup`) to avoid conflicts.

## `@payloadcms/db` typing

Database adapters (`@payloadcms/db-postgres`, `@payloadcms/db-mongodb`, etc.) are typed against the same generated `Config` / `GeneratedTypes`, so once the `declare module 'payload'` augmentation is in place, query/result types from the configured adapter flow through the Local API automatically — no separate type wiring is needed.

## TypeScript gotchas
- Re-run `payload generate:types` after any config change; the file is a build artifact, not hand-edited.
- With a `/src` config, set `PAYLOAD_CONFIG_PATH` or generation cannot find the config.
- Keep `declare: true` for normal apps; only disable it when the types are shared with non-Payload projects (then add the `declare module` block manually).
- `interfaceName` collisions surface at the top level — scope names defensively.
