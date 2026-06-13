> Source: https://payloadcms.com/docs/production/deployment, https://payloadcms.com/docs/production/building-without-a-db-connection, https://payloadcms.com/docs/production/preventing-abuse, https://payloadcms.com/docs/performance/overview (Payload CMS v3, fetched 2026-06-13)

# Payload CMS v3 — Deployment & Production

Payload v3 runs entirely inside Next.js, so deploying Payload is essentially deploying a Next.js app. It can deploy anywhere Next.js runs.

---

## 1. Production deployment

### Build steps

Projects scaffolded with `create-payload-app` include npm scripts for the standard Next.js flow:

- **Build:** `next build` (exposed as the `build` script). Compiles Payload + Next.js for production.
- **Start:** `next start` (exposed as the `start` script). Runs the production server — this differs from `next dev`.

### Environment variables

Configure these on your deployment platform:

- **`PAYLOAD_SECRET`** — a long, complex, unguessable string used to encrypt data and sign tokens. It must be "impossible to guess and extremely difficult for brute-force attacks to crack." Treat it like a master key.
- **`DATABASE_URL`** — connection string for your Postgres or MongoDB database.
- **`PAYLOAD_CONFIG_PATH`** — path to your Payload config (when not auto-detected).
- **`NODE_ENV`** — set to `production`.

### Production security checklist

1. Verify `secret` (`PAYLOAD_SECRET`) is sufficiently complex.
2. Thoroughly test all Access Control functions.
3. If public registration is enabled, ensure new users get restricted permissions.
4. Enable secure cookies with a valid SSL certificate.
5. Configure anti-abuse measures (login attempt limits, GraphQL complexity limits, depth settings — see §3).

### Supported platforms

Vercel, Netlify, SST, DigitalOcean, AWS, Payload Cloud, and self-hosted environments. Anywhere Next.js can run.

### Serverless / filesystem considerations

- **Ephemeral filesystems** (Heroku, DigitalOcean App Platform, most serverless): files written to disk are **deleted on restart**. Do **not** store uploads on the local filesystem.
- **Persistent filesystems** (EC2, DigitalOcean Droplets, traditional hosts): local uploads persist.
- For ephemeral/serverless environments, use an official **cloud storage adapter** instead of local upload storage:
  - AWS S3
  - Azure Blob Storage
  - Google Cloud Storage
  - Vercel Blob Storage
  - Uploadthing

### Database notes

- **Region:** host the database in the same region as your server to minimize latency.
- **AWS DocumentDB** (via `mongooseAdapter`): set auth options in `connectOptions`, and set `connectOptions.useFacet = false` (DocumentDB doesn't support the `$facet` aggregation stage).
- **Azure Cosmos DB:** apply the compatibility preset:

```javascript
import { mongooseAdapter, compatibilityOptions } from '@payloadcms/db-mongodb'

export default buildConfig({
  db: mongooseAdapter({
    url: process.env.DATABASE_URL,
    ...compatibilityOptions.cosmosdb,
    indexSortableFields: true,
  }),
})
```

`compatibilityOptions.cosmosdb` enables: `bulkOperationsSingleTransaction: true`, `transactionOptions: false`, `useJoinAggregations: false`, `usePipelineInSortLookup: false`.

---

## 2. Docker deployment

Set Next.js `output: 'standalone'` so the build produces a self-contained server bundle:

```javascript
// next.config.js
const nextConfig = {
  output: 'standalone',
}
```

### Multi-stage Dockerfile

```dockerfile
# Dockerfile
FROM node:24-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* ./
RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN \
  if [ -f yarn.lock ]; then yarn run build; \
  elif [ -f package-lock.json ]; then npm run build; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm run build; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Production image
FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
RUN mkdir .next && chown nextjs:nodejs .next
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT 3000
CMD HOSTNAME="0.0.0.0" node server.js
```

### docker-compose (dev with MongoDB)

```yaml
version: '3'

services:
  payload:
    image: node:24-alpine
    ports:
      - '3000:3000'
    volumes:
      - .:/home/node/app
      - node_modules:/home/node/app/node_modules
    working_dir: /home/node/app/
    command: sh -c "corepack enable && corepack prepare pnpm@latest --activate && pnpm install && pnpm dev"
    depends_on:
      - mongo
    env_file:
      - .env

  mongo:
    image: mongo:latest
    ports:
      - '27017:27017'
    command:
      - --storageEngine=wiredTiger
    volumes:
      - data:/data/db
    logging:
      driver: none

volumes:
  data:
  node_modules:
```

---

## 3. Building without a DB connection

**The problem:** Payload itself doesn't need a DB connection to build, but Next.js **Static Site Generation (SSG)** does — when a route segment uses SSG (the default) and calls the Payload Local API, the build needs the database.

> Note: the `building-without-a-db-connection` docs cover this via Next.js build modes, not a `PAYLOAD_DISABLE_ADMIN` flag. There is no `PAYLOAD_DISABLE_ADMIN` build-time DB-skip flag in this page.

### Solution 1 — Next.js experimental build mode (split compile / generate)

Compile code without a DB (pages render dynamically for now):

```bash
pnpm next build --experimental-build-mode compile
```

Later, when the DB is available, generate the static pages:

```bash
pnpm next build --experimental-build-mode generate
```

**Env var gotcha:** in `compile` mode, `NEXT_PUBLIC_*` variables are **not** inlined and become `undefined` on the client. Options:

- Run `generate` mode when the DB is available, or
- If there's no DB connection at all, run:

```bash
pnpm next build --experimental-build-mode generate-env
```

### Solution 2 — Opt out of SSG per route

Add to the route segment:

```javascript
export const dynamic = 'force-dynamic'
```

**Gotcha:** this disables static optimization and can significantly degrade site performance. Prefer Solution 1 when you want static pages.

---

## 4. Preventing API abuse

### Failed login protection (brute force)

On any auth-enabled collection, set a low `maxLoginAttempts` and a `lockTime` (in milliseconds). After too many failed attempts, the account is locked for `lockTime`.

```typescript
{
  slug: 'users',
  auth: {
    maxLoginAttempts: 5,
    lockTime: 600 * 1000, // 10 minutes in ms
  },
  fields: [/* ... */],
}
```

### Query depth limits

`maxDepth` on the Payload Config caps how deeply relationships are populated. Circular relationships can otherwise cause infinite population loops and crash the server.

- Default `maxDepth` is `10`.
- Keep it "as small as possible without interrupting dev experience."

```typescript
export default buildConfig({
  maxDepth: 10,
  // ...
})
```

### GraphQL complexity & introspection

GraphQL queries can be weaponized via expensive nested requests. Payload assigns a complexity cost per field (baseline `1`; `relationship` and `upload` fields cost `10` each) and rejects requests exceeding `maxComplexity`.

```typescript
export default buildConfig({
  graphQL: {
    maxComplexity: 1000,
  },
})
```

If GraphQL isn't used, disable it entirely to avoid schema generation and route registration:

```typescript
export default buildConfig({
  graphQL: {
    disable: true,
  },
})
```

### CSRF & CORS

- **CSRF** verification authenticates each API request to block cross-site attacks.
- **CORS** restricts which origins can hit your API.
- Both are essential for production headless deployments.

### File upload security

Payload does not execute uploaded files server-side. Additional mitigations:
- Email verification for user registration.
- Restrictive `create`/`update` access controls.
- Third-party antivirus scanning via hooks.

> Note: this page does not document a built-in rate limiter or a "disable Local API" feature as separate abuse controls.

---

## 5. Performance

### Database

- **Region proximity:** host the database in the same region as the server.
- **Indexes:** add indexes on frequently queried fields. With an index, the DB uses it to locate data quickly instead of scanning the whole document. (Set `index: true` on a field, or `unique: true` which also indexes.)

### Query optimization

- **Select** — retrieve only the fields you need to shrink payloads.
- **Populate / depth** — control relationship expansion. Use a low `depth`, and `defaultPopulate` / `populate` to fetch only the related fields you need.
- **Pagination** — use `limit` + pagination to bound dataset size.
- **Direct DB calls** — when you don't need hooks/validation/access control, bypass API overhead with `payload.db.*` methods:

```javascript
await payload.db.updateOne({
  collection: 'posts',
  id: post.id,
  data: { title: 'New Title' },
  returning: false, // skip returning the doc to save computation
})
```

### Request lifecycle overhead

Querying through the Payload APIs runs hooks, access control, validations, etc. — all of which add overhead. To minimize:
- Keep hooks lightweight.
- Make validations efficient and conditionally executed.
- Avoid memory leaks.
- Offload long-running work (e.g., to jobs/queues).

### Admin Panel performance

- **Block references:** reference shared blocks instead of duplicating block definitions to reduce config bloat.
- **Custom components:** apply React best practices — memoization, lazy loading, minimizing re-renders.
- **UI imports:** import from full paths (e.g. `@payloadcms/ui/elements/Button`) in front-end code to avoid bundling the entire `@payloadcms/ui` package.

### Development performance

- Enable **Turbopack** in Next.js 15+ for faster compilation.
- Set `devBundleServerPackages: false` in the `withPayload` config to skip bundling server modules during development.

### Caching tips

- Pair the DB strategies above (indexes, select, low depth, pagination) with Next.js caching (SSG/ISR) where possible — see §3 for building static pages.
- Use direct `payload.db` calls and `returning: false` to cut unnecessary computation on writes.
