> Source: https://payloadcms.com/docs/authentication/overview, https://payloadcms.com/docs/authentication/operations, https://payloadcms.com/docs/authentication/email, https://payloadcms.com/docs/authentication/cookies, https://payloadcms.com/docs/authentication/jwt, https://payloadcms.com/docs/authentication/api-keys, https://payloadcms.com/docs/authentication/custom-strategies, https://payloadcms.com/docs/authentication/token-data (Payload CMS v3 docs, fetched 2026-06-13)

# Payload CMS v3 — Authentication

Authentication is enabled per-collection via the `auth` property. When enabled, Payload automatically injects `hash`, `salt`, and `email` fields and wires up the full set of auth operations (login, logout, refresh, me, forgot/reset password, verify, unlock) across REST, GraphQL, and the Local API.

---

## 1. Enabling Auth on a Collection

Minimal — works for most apps:

```typescript
import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  fields: [],
}
```

### Full auth options object

```typescript
auth: {
  tokenExpiration: 7200,        // seconds the user stays logged in (JWT + cookie expiry)
  verify: true,                 // require email verification before login (true | options object)
  maxLoginAttempts: 5,          // lock the user after N failed attempts (0 disables locking)
  lockTime: 600 * 1000,         // lockout duration in MILLISECONDS
  useAPIKey: false,             // enable per-user API keys
  useSessions: true,            // use sessions (default true); set false for stateless JWTs
  depth: 0,                     // population depth of the user doc embedded in the JWT (default 0)
  disableLocalStrategy: false,  // disable built-in email/password strategy
  removeTokenFromResponses: false, // strip token from login/refresh responses
  loginWithUsername: false,     // log in with username instead of email
  cookies: {
    secure: true,
    sameSite: 'Lax',            // or 'None' for cross-domain
    domain: undefined,
  },
  forgotPassword: {
    // generateEmailHTML, generateEmailSubject, expiration
  },
  strategies: [],               // custom auth strategies
}
```

### Option reference

| Option | Type | Description |
|---|---|---|
| `tokenExpiration` | number | Seconds before the JWT and HTTP-only cookie expire. |
| `verify` | boolean \| object | Require email verification. Object form supports `generateEmailHTML` / `generateEmailSubject`. |
| `maxLoginAttempts` | number | Max failed logins before automatic lockout. `0` disables locking. |
| `lockTime` | number | Lockout duration **in milliseconds** after exceeding attempts. |
| `useAPIKey` | boolean | Enable per-user API key generation. |
| `useSessions` | boolean | Use sessions (default `true`) or stateless JWTs (`false`). |
| `depth` | number | Population depth of the user document embedded in the JWT. Default `0`. |
| `disableLocalStrategy` | boolean | Disable built-in local (email/password) strategy — for custom/API-key-only auth. |
| `removeTokenFromResponses` | boolean | Strip tokens from API responses (login/refresh) when you don't want them exposed. |
| `loginWithUsername` | boolean | Authenticate with a username/password instead of email. |
| `cookies` | object | Cookie settings: `secure`, `sameSite`, `domain`. `httpOnly` is always `true`. |
| `forgotPassword` | object | Customize forgot-password: `expiration`, `generateEmailHTML`, `generateEmailSubject`. |
| `strategies` | AuthStrategy[] | Array of custom authentication strategies. |

### Default behavior

Enabling auth injects `hash`, `salt`, and `email` fields automatically and exposes complete user workflows (account creation, login/logout, password reset) across REST, Local, and GraphQL APIs.

---

## 2. Auth Operations

Replace `[collection-slug]` with the slug and `[collection-singular-label]` with the GraphQL singular label.

### Login

Authenticate with email + password; sets an HTTP-only cookie and returns a token.

```javascript
// REST
fetch('http://localhost:3000/api/[collection-slug]/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'dev@payloadcms.com', password: 'password-here' }),
})

// Local API
const result = await payload.login({
  collection: 'collection-slug',
  data: { email: 'dev@payloadcms.com', password: 'password-here' },
})
```

```graphql
mutation {
  login[collection-singular-label](email: "dev@payloadcms.com", password: "password") {
    user { email }
    token
    exp
  }
}
```

Returns: `user`, `token`, `exp` (Unix timestamp).

### Logout

Deletes the HTTP-only cookie. Pass `allSessions: true` to end all sessions at once.

```javascript
fetch('http://localhost:3000/api/[collection-slug]/logout?allSessions=false', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
})
```

```graphql
mutation { logoutUser(allSessions: false) }
```

### Me

Returns the currently authenticated user, or `null`.

```javascript
fetch('http://localhost:3000/api/[collection-slug]/me') // GET
```

Returns: `user` (with `email`, `id`, timestamps), `token`, `exp`.

```graphql
query {
  me[collection-singular-label] {
    user { email }
    exp
  }
}
```

### Refresh Token

Get a new token from an existing, **non-expired** token.

```javascript
fetch('http://localhost:3000/api/[collection-slug]/refresh-token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
})
```

Returns: updated `user`, `refreshedToken`, `exp`.

### Forgot Password

Generates a reset token and emails it to the user.

```javascript
// REST
fetch('http://localhost:3000/api/[collection-slug]/forgot-password', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'dev@payloadcms.com' }),
})

// Local API — disableEmail returns the token instead of sending mail
const token = await payload.forgotPassword({
  collection: 'collection-slug',
  data: { email: 'dev@payloadcms.com' },
  disableEmail: false,
})
```

### Reset Password

Sets a new password using the token from forgot-password.

```javascript
fetch('http://localhost:3000/api/[collection-slug]/reset-password', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ token: 'TOKEN_GOES_HERE', password: 'new-password' }),
})
```

Returns: `user`, new `token`, `exp`.

### Verify (by email)

Activates an unverified account (only when `verify` is enabled).

```javascript
// REST
fetch(`http://localhost:3000/api/[collection-slug]/verify/${TOKEN}`, { method: 'POST' })

// Local API
await payload.verifyEmail({ collection: 'collection-slug', token: 'TOKEN_HERE' })
```

> The token is stored as a hidden `_verificationToken` field on the user document; retrieve it with `showHiddenFields: true`.

### Unlock

Manually unlocks a user locked out by exceeding `maxLoginAttempts`. Guarded by the collection's `unlock` access function.

```javascript
fetch('http://localhost:3000/api/[collection-slug]/unlock', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
})

// Local API
await payload.unlock({ collection: 'collection-slug' })
```

### Access

`GET /api/access` returns what the logged-in user can/can't do across collections and globals (create/read/update/delete + field-level). Document-level: `/api/[collection-slug]/access/:id` or `/api/[global-slug]/access`.

---

## 3. Authentication Emails

Email auth covers two workflows: **verification** and **forgot password**. Both expose `generateEmailHTML` and `generateEmailSubject`, each receiving `{ req, token, user }` (subject receives `{ req, user }`).

### Email verification

```typescript
export const Customers: CollectionConfig = {
  auth: {
    verify: {
      generateEmailHTML: ({ req, token, user }) => {
        const url = `https://yourfrontend.com/verify?token=${token}`
        return `Hey ${user.email}, verify your email by clicking here: ${url}`
      },
    },
  },
}
```

> **Gotcha:** If you send users to your own frontend URL, **you** must call the Payload REST/GraphQL verify operation yourself from that page.

### Forgot password customization

`auth.forgotPassword` options: `expiration` (token validity in **ms**), `generateEmailHTML`, `generateEmailSubject`.

```typescript
auth: {
  forgotPassword: {
    generateEmailHTML: ({ req, token, user }) => {
      const resetPasswordURL = `https://yourfrontend.com/reset-password?token=${token}`
      return `
        <!doctype html><html><body>
        <h1>Here is my custom email template!</h1>
        <p>Hello, ${user.email}!</p>
        <p>Click below to reset your password.</p>
        <p><a href="${resetPasswordURL}">${resetPasswordURL}</a></p>
        </body></html>`
    },
    generateEmailSubject: ({ req, user }) => `Hey ${user.email}, reset your password!`,
  },
}
```

> Payload ships a default reset page at `${serverURL}/admin/reset/${token}` — no custom frontend required.

---

## 4. Auth Strategies

Payload supports three request-authentication strategies that can coexist: **HTTP-only Cookie**, **JWT (Authorization header)**, and **API Key**. Plus fully **custom** strategies.

### Cookie strategy

Modern browsers send the HTTP-only auth cookie automatically for same-domain requests. The cookie is set/cleared by `login`, `logout`, `refresh`, and read by `me`.

Cookie config (`auth.cookies`):

```typescript
{
  slug: 'users',
  auth: {
    cookies: {
      sameSite: 'None',  // allows cross-domain transmission
      secure: true,      // HTTPS-only (only works on HTTPS; disable for http://localhost in dev)
      // httpOnly is true by default — not accessible to JavaScript
      // domain: '.example.com' — share across subdomains
    },
  },
}
```

Cross-domain fetch must opt into credentials:

```typescript
await fetch('http://localhost:3000/api/pages', { credentials: 'include' })
```

**CSRF protection** — whitelist trusted frontends at config level (serverURL is added by default):

```typescript
const config = buildConfig({
  serverURL: 'https://my-payload-instance.com',
  csrf: [
    'https://your-frontend-app.com',
    'https://your-other-frontend-app.com',
  ],
  collections: [/* ... */],
})
```

Cross-domain approaches: (a) use **subdomains** (cookies cross subdomains freely, e.g. `api.example.com` → `example.com`), or (b) set `sameSite: 'None'` + `secure: true` (requires HTTPS). With CORS, replace wildcard with an explicit domain list.

### JWT strategy (Authorization header)

After login, the response includes `token`. Send it on subsequent requests using Payload's **`JWT` prefix** (NOT `Bearer`):

```
Authorization: JWT ${user.token}
```

Flow: POST credentials to `/api/users/login` → receive `token` → include in the `Authorization: JWT <token>` header.

> **External validation gotcha:** Payload does not use your raw `PAYLOAD_SECRET` to sign tokens. It processes the secret with **SHA-256 and takes the first 32 characters**. Use that processed value when verifying tokens in external services.

Set `removeTokenFromResponses: true` to omit the token from auth responses when you don't want it exposed.

### API Key strategy

Enable per-user API keys with `useAPIKey: true`:

```typescript
export const ThirdPartyAccess: CollectionConfig = {
  slug: 'third-party-access',
  auth: {
    useAPIKey: true,
  },
  fields: [],
}
```

API keys are: per-user, **non-expiring**, **encrypted at rest**, and **invalidated if `PAYLOAD_SECRET` changes**. The Admin Panel exposes an `enableAPIKey` toggle + key generator per user document.

Authorization header format includes the collection slug:

```
Authorization: {collection-slug} API-Key {apiKey}
```

```typescript
const response = await fetch('http://localhost:3000/api/pages', {
  headers: {
    Authorization: `${Users.slug} API-Key ${YOUR_API_KEY}`,
  },
})
```

API-key-only collections (no email/password) — disable the local strategy:

```typescript
export const ThirdPartyAccess: CollectionConfig = {
  slug: 'third-party-access',
  auth: {
    useAPIKey: true,
    disableLocalStrategy: true,
  },
}
```

API keys respect the same Access Control rules as standard auth.

### Custom strategies

A strategy is a way to authenticate a request. Each strategy object has:

- `name` (required) — identifier string.
- `authenticate` (required) — async function that returns the user.

`authenticate` arguments:

| Parameter | Type | Description |
|---|---|---|
| `canSetHeaders` | boolean | Whether response headers can be modified (default `false`). |
| `headers` | Headers | Incoming request headers. |
| `payload` | Payload | Payload instance for DB queries. |
| `isGraphQL` | boolean | Whether executing within the GraphQL endpoint (default `false`). |

Return shape:

```typescript
{
  user: {
    collection: string  // the user's collection slug
    // ...user document fields
  } | null,            // null if authentication fails
  responseHeaders?: Headers
}
```

Config:

```typescript
auth: {
  disableLocalStrategy: true,
  strategies: [
    {
      name: 'custom-strategy',
      authenticate: async ({ payload, headers }) => {
        // extract identity from headers, look up user...
        // return { user: { collection: 'users', ...userDoc } }
        // or     { user: null }
      },
    },
  ],
}
```

> **Gotcha:** Strategy changes require a **full server restart** — hot reloading is not supported.

---

## 5. Token Data & Accessing the User

During request processing, the authenticated user is attached to `req.user`, containing the JWT payload configured for that collection. Access it in Access Control functions and Hooks.

### Adding custom data to the JWT — `saveToJWT`

Set `saveToJWT` on a field to include it in the token. Works on regular fields, group fields, and tab fields.

```javascript
{
  saveToJWT: true,
  type: 'select',
  name: 'role',
  options: ['super-admin', 'user'],
}
```

- `saveToJWT: true` — include the field under its own name.
- `saveToJWT: false` — exclude a field nested in a group/tab that would otherwise be included.
- `saveToJWT: 'customKey'` (string) — store under an alternative JWT key name.

### Using token data in access control

```javascript
access: {
  read: ({ req, data }) => {
    if (!req?.user) return false
    if (req.user?.role === 'super-admin') return true
    return data.owner === req.user.id
  },
}
```

This pattern (reading custom user fields off `req.user`) is the foundation of role-based access in hooks and access functions.

---

## Quick Reference

| Concern | Key |
|---|---|
| Enable auth | `auth: true` or options object |
| Token expiry | `tokenExpiration` (seconds) |
| Email verification | `verify: true` / `{ generateEmailHTML, generateEmailSubject }` |
| Lockout | `maxLoginAttempts` (count) + `lockTime` (ms) |
| Cookie header | sent automatically same-domain; `credentials: 'include'` cross-domain |
| JWT header | `Authorization: JWT <token>` (not Bearer) |
| API key header | `Authorization: <collection-slug> API-Key <key>` |
| External JWT secret | SHA-256(PAYLOAD_SECRET), first 32 chars |
| Add to JWT | `saveToJWT: true | false | 'key'` |
| Access user | `req.user` |
| Custom auth | `auth.strategies: [{ name, authenticate }]` |
