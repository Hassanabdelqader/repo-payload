import { request } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

export const BASE_URL = 'http://localhost:3000'
export const PASSWORD = 'Test1234!'

export type Creds = { email: string; password: string }

/** Loose document/response shapes for typed test assertions (REST JSON). */
export type Rel = number | string | { id: number | string; slug?: string }
export type AnyDoc = {
  id: number | string
  slug?: string
  email?: string
  roles?: string[] | null
  tenant?: Rel
  tenants?: { tenant: Rel; roles?: string[] }[] | null
}
export type ListResp = { docs: AnyDoc[]; totalDocs: number; limit?: number; page?: number }
export type DocResp = { doc: AnyDoc; message?: string }
export type MeResp = { user: AnyDoc | null }

/** Normalize a relationship value to its id as a string. */
export const relId = (value: Rel | undefined): string =>
  String(value && typeof value === 'object' ? value.id : value)

export const CREDENTIALS = {
  superAdmin: { email: 'superadmin@platform.test', password: PASSWORD },
  brightAdmin: { email: 'bright-admin@platform.test', password: PASSWORD },
  brightEditor: { email: 'bright-editor@platform.test', password: PASSWORD },
  shoplyAdmin: { email: 'shoply-admin@platform.test', password: PASSWORD },
  pausedAdmin: { email: 'paused-admin@platform.test', password: PASSWORD },
  goneAdmin: { email: 'gone-admin@platform.test', password: PASSWORD },
} satisfies Record<string, Creds>

/** Create an authenticated API context (cookie jar holds the payload-token). */
export const loginCtx = async (creds: Creds): Promise<APIRequestContext> => {
  const ctx = await request.newContext({ baseURL: BASE_URL })
  const res = await ctx.post('/api/users/login', { data: creds })
  if (!res.ok()) {
    throw new Error(`Login failed for ${creds.email}: ${res.status()}`)
  }
  return ctx
}

/** Log in through the admin UI. */
export const loginUI = async (page: Page, creds: Creds): Promise<void> => {
  await page.goto('/admin')
  await page.fill('#field-email', creds.email)
  await page.fill('#field-password', creds.password)
  await page.click('button[type="submit"]')
  // Wait for the post-login redirect to the dashboard — NOT the /admin/login page
  // (which also contains "/admin").
  await page.waitForURL((url) => url.pathname.includes('/admin') && !url.pathname.includes('/login'))
}

/** Build credentials for a seeded tenant user, e.g. tenantCreds('bright', 'admin'). */
export const tenantCreds = (slug: string, role: 'admin' | 'editor'): Creds => ({
  email: `${slug}-${role}@platform.test`,
  password: PASSWORD,
})

/** All seeded tenant slugs with their features/status (mirrors src/seed/index.ts). */
export const SEEDED_TENANTS = [
  { slug: 'acme', features: ['landing'], status: 'active' },
  { slug: 'bright', features: ['cms'], status: 'active' },
  { slug: 'shoply', features: ['ecommerce'], status: 'active' },
  { slug: 'omni', features: ['landing', 'cms', 'ecommerce'], status: 'active' },
  { slug: 'paused', features: ['cms', 'ecommerce'], status: 'suspended' },
  { slug: 'gone', features: ['landing'], status: 'deactivated' },
] as const

/** Resolve a tenant's numeric/string ID by slug, using an authed context. */
export const tenantIdBySlug = async (ctx: APIRequestContext, slug: string): Promise<number | string> => {
  const res = await ctx.get(`/api/tenants?where[slug][equals]=${slug}&limit=1`)
  const body = (await res.json()) as { docs: { id: number | string }[] }
  const tenant = body.docs[0]
  if (!tenant) {
    throw new Error(`Tenant not found for slug "${slug}"`)
  }
  return tenant.id
}
