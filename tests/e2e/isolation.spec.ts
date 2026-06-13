import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx, tenantIdBySlug } from './helpers'

type WithTenant = { id: number | string; tenant: number | string | { id: number | string } }

const tenantId = (value: WithTenant['tenant']): string =>
  String(typeof value === 'object' ? value.id : value)

test.describe('Tenant isolation', () => {
  test('a tenant admin only sees their own tenant content', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightAdmin)
    const brightId = await tenantIdBySlug(ctx, 'bright')

    const res = await ctx.get('/api/posts?limit=100&depth=0')
    const body = (await res.json()) as { docs: WithTenant[] }
    expect(body.docs.length).toBeGreaterThan(0)
    for (const post of body.docs) {
      expect(tenantId(post.tenant)).toBe(String(brightId))
    }
    await ctx.dispose()
  })

  test("a tenant admin cannot read another tenant's document by id", async () => {
    // Super admin locates a Shoply product.
    const admin = await loginCtx(CREDENTIALS.superAdmin)
    const shoplyId = await tenantIdBySlug(admin, 'shoply')
    const productsRes = await admin.get(`/api/products?where[tenant][equals]=${shoplyId}&limit=1&depth=0`)
    const products = (await productsRes.json()) as { docs: WithTenant[] }
    const shoplyProduct = products.docs[0]
    expect(shoplyProduct).toBeTruthy()
    await admin.dispose()

    // Bright admin must NOT be able to read it.
    const bright = await loginCtx(CREDENTIALS.brightAdmin)
    const res = await bright.get(`/api/products/${shoplyProduct.id}`)
    expect(res.ok()).toBeFalsy()
    await bright.dispose()
  })

  test('a tenant admin cannot create content for another tenant', async () => {
    const bright = await loginCtx(CREDENTIALS.brightAdmin)
    const shoplyId = await loginCtx(CREDENTIALS.superAdmin).then((c) => tenantIdBySlug(c, 'shoply'))

    const res = await bright.post('/api/posts', {
      data: { title: 'Cross-tenant attempt', slug: 'cross-tenant', tenant: shoplyId },
    })
    expect(res.ok()).toBeFalsy()
    await bright.dispose()
  })
})
