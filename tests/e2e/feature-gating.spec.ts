import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx, tenantCreds, tenantIdBySlug } from './helpers'

type Kind = 'page' | 'post' | 'product'

const COLLECTION: Record<Kind, string> = { page: 'pages', post: 'posts', product: 'products' }

// Expected create permission per tenant (acting as that tenant's admin),
// based on each tenant's enabled features.
const MATRIX: { slug: string; page: boolean; post: boolean; product: boolean }[] = [
  { slug: 'acme', page: true, post: false, product: false }, // landing
  { slug: 'bright', page: true, post: true, product: false }, // cms
  { slug: 'shoply', page: false, post: false, product: true }, // ecommerce
  { slug: 'omni', page: true, post: true, product: true }, // all
]

const body = (kind: Kind): Record<string, unknown> => {
  const stamp = Date.now() + Math.floor(performance.now())
  const base = { title: `FG ${kind}`, slug: `fg-${kind}-${stamp}`, _status: 'draft' }
  return kind === 'product' ? { ...base, price: 10 } : base
}

test.describe('Feature gating', () => {
  for (const t of MATRIX) {
    for (const kind of ['page', 'post', 'product'] as Kind[]) {
      const allowed = t[kind]
      test(`${t.slug} admin ${allowed ? 'can' : 'cannot'} create a ${kind}`, async () => {
        const ctx = await loginCtx(tenantCreds(t.slug, 'admin'))
        const res = await ctx.post(`/api/${COLLECTION[kind]}`, { data: body(kind) })
        expect(res.ok()).toBe(allowed)
        await ctx.dispose()
      })
    }
  }

  test('super admin bypasses feature gating (product for a cms-only tenant)', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const brightId = await tenantIdBySlug(ctx, 'bright')
    const res = await ctx.post('/api/products', {
      data: { title: 'Super product', slug: `super-prod-${Date.now()}`, price: 5, tenant: brightId, _status: 'draft' },
    })
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })
})
