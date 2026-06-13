> Source:
> - https://payloadcms.com/docs/configuration/overview
> - https://payloadcms.com/docs/configuration/environment-vars

# Payload CMS v3 — Configuration

Payload is a config-based, code-first CMS and application framework. The Payload Config is a **deeply, strongly typed** object that controls database selection, the admin panel, authentication, access control, and your full schema.

> The Payload Config is **server-only** and cannot contain client-side code.

## buildConfig

The config is defined with the `buildConfig` function in `payload.config.ts`:

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  // Your config goes here
})
```

### Minimal config

```typescript
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET,
  db: mongooseAdapter({
    url: process.env.DATABASE_URL,
  }),
  collections: [
    {
      slug: 'pages',
      fields: [
        {
          name: 'title',
          type: 'text',
        },
      ],
    },
  ],
})
```

## Config File Location & Conventions

Payload automatically searches for `payload.config.ts` in this order:

1. Root current working directory.
2. `compilerOptions.rootDir` in `tsconfig.json` (development mode).
3. `compilerOptions.outDir` in `tsconfig.json` (production mode).
4. The `dist` directory.

### Custom config location

Set the `PAYLOAD_CONFIG_PATH` environment variable:

```json
{
  "scripts": {
    "payload": "PAYLOAD_CONFIG_PATH=/path/to/custom-config.ts payload"
  }
}
```

## Top-Level Config Options

`*` = required.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `secret` * | `string` | Required | Secure string used for encryption and password hashing. |
| `db` * | `DatabaseAdapter` | Required | Database adapter (mongoose / postgres / sqlite). |
| `collections` | `Collection[]` | `[]` | Array of collection definitions. |
| `globals` | `Global[]` | `[]` | Array of global configurations. |
| `admin` | `AdminConfig` | — | Admin panel settings, custom components, live preview. |
| `editor` | `RichTextEditor` | — | Rich text editor for `richText` fields (e.g. `lexicalEditor()`). |
| `serverURL` | `string` | — | Absolute URL including protocol, e.g. `https://example.com`. |
| `cors` | `string \| CORSConfig` | — | CORS: wildcard `'*'` or object with `origins` and `headers`. |
| `csrf` | `string[]` | — | Whitelist array of URLs for CSRF protection. |
| `cookiePrefix` | `string` | — | String prefixed to all Payload cookies. |
| `plugins` | `Plugin[]` | `[]` | Array of plugin instances. |
| `localization` | `LocalizationConfig` | — | Multi-locale content translation settings. |
| `i18n` | `I18nConfig` | English-only | Admin UI internationalization languages. |
| `typescript` | `TypeScriptConfig` | — | TypeScript code generation / type settings (see below). |
| `graphQL` | `GraphQLConfig` | — | GraphQL queries, mutations, complexity limits. |
| `routes` | `RoutesConfig` | — | Custom routing structure configuration. |
| `onInit` | `(payload: Payload) => void` | — | Function called after startup. |
| `hooks` | `Hook[]` | — | Array of root-level hooks. |
| `email` | `EmailConfig` | — | Email adapter configuration. |
| `logger` | `Logger \| { options, destination }` | — | Pino logger options or instance (see below). |
| `debug` | `boolean` | `false` | Enable detailed error information. |
| `telemetry` | `boolean` | `true` | Set `false` to opt out of anonymous usage analytics. |
| `sharp` | `SharpModule` | — | Image processing module (cropping / resizing). |
| `custom` | `Record<string, any>` | — | Extension point for arbitrary custom data. |
| `bin` | `BinScript[]` | — | Custom bin scripts for `npx payload` commands. |
| `defaultDepth` | `number` | — | Default query depth when not specified per-request. |
| `defaultMaxTextLength` | `number` | — | Maximum string length application-wide. |
| `maxDepth` | `number` | `10` | Maximum allowed query depth. |
| `indexSortableFields` | `boolean` | — | Auto-index sortable top-level fields. |
| `upload` | `UploadConfig` | — | Base upload configuration. |
| `compatibility` | `CompatibilityFlags` | — | Flags for compatibility with earlier Payload versions. |
| `folders` | `FoldersConfig` | — | Global folder settings. |
| `queryPresets` | `QueryPresetsConfig` | — | Collection query preset configuration. |
| `endpoints` | `Endpoint[]` | — | Custom API endpoints. |

### `typescript` sub-options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `autoGenerate` | `boolean` | `true` | Auto-generate TS interfaces for collections/globals. |
| `declare` | `boolean` | `true` | Add a `declare` block for Local API type safety. |
| `outputFile` | `string` | — | Absolute path for generated types output. |
| `strictDraftTypes` | `boolean` | `false` | Strict type safety for draft mode. |

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  typescript: {
    autoGenerate: true,
    declare: true,
    outputFile: '/absolute/path/payload-types.ts',
    strictDraftTypes: false,
  },
})
```

## CORS

Allow all origins:

```typescript
cors: '*'
```

Restrict origins and allow custom headers:

```typescript
cors: {
  origins: ['http://localhost:3000'],
  headers: ['x-custom-header'],
}
```

## Logger

**1. Options (with optional destination stream):**

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  logger: {
    options: { level: 'debug' },
  },
})
```

**2. A pre-instantiated logger:**

```typescript
import { buildConfig } from 'payload'
import { pino } from 'pino'
import pinoPretty from 'pino-pretty'

const logger = pino({ level: 'debug' }, pinoPretty({ colorize: true }))

export default buildConfig({
  logger,
})
```

**3. Disable logging entirely:**

```bash
DISABLE_LOGGING=true node server.js
```

## Custom Bin Scripts

**Step 1 — create `seed.ts`:**

```typescript
import type { SanitizedConfig } from 'payload'
import payload from 'payload'

export const script = async (config: SanitizedConfig) => {
  await payload.init({ config })
  await payload.create({
    collection: 'pages',
    data: { title: 'my title' },
  })
  payload.logger.info('Successfully seeded!')
  process.exit(0)
}
```

**Step 2 — register in config:**

```typescript
import path from 'path'

export default buildConfig({
  bin: [
    {
      scriptPath: path.resolve(__dirname, 'seed.ts'),
      key: 'seed',
    },
  ],
})
```

**Run it:**

```bash
pnpm payload seed
```

**Run on a schedule:**

```bash
pnpm payload run ./myScript.ts --cron "0 * * * *"
```

## Environment Variables

Environment variables store sensitive info (API keys, DB credentials). Payload reads them through `process.env`:

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  serverURL: process.env.SERVER_URL,
  // ...
})
```

### `.env` setup (Next.js)

Create a `.env` file at the project root — Next.js loads it automatically, no extra setup:

```
PAYLOAD_SECRET=your-long-random-secret-string
DATABASE_URI=mongodb://localhost:27017/my-database
SERVER_URL=localhost:3000
```

- **`PAYLOAD_SECRET`** — feeds the required `secret` config option; used for encryption and password hashing. Keep it secret and stable (changing it invalidates existing hashed data/tokens).
- **`DATABASE_URI`** / `DATABASE_URL` — the connection string passed to the DB adapter's `url`. (Templates name this var differently — `DATABASE_URI` vs `DATABASE_URL` — match what the adapter reads.)

### Client-side exposure: the `NEXT_PUBLIC_` rule

The Admin Panel **excludes env vars from the client bundle by default** for security. To expose a var to client-side code, prefix it with `NEXT_PUBLIC_`:

```
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_XXXXXXXXXXXXXXXXXX
```

Access it in a client component:

```typescript
'use client'
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
```

> **Critical:** Only prefix variables that are safe for the public to read in plain text. Never expose secret keys or tokens via `NEXT_PUBLIC_`.

### Outside Next.js

For non-Next.js projects, load env vars with `dotenv` at the entry point **before** importing the config:

```typescript
import dotenv from 'dotenv'
dotenv.config()

import { buildConfig } from 'payload'
```
