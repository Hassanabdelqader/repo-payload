import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx, relId, tenantCreds, tenantIdBySlug } from './helpers'
import type { DocResp, ListResp } from './helpers'

test.describe('Isolation (extended)', () => {
  test('tenant admin reads only their own tenant via /api/tenants', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'admin'))
    const body = (await (await ctx.get('/api/tenants?limit=100')).json()) as ListResp
    expect(body.docs.length).toBe(1)
    expect(body.docs[0]?.slug).toBe('bright')
    await ctx.dispose()
  })

  test('editor reads only their own tenant via /api/tenants', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'editor'))
    const body = (await (await ctx.get('/api/tenants?limit=100')).json()) as ListResp
    expect(body.docs.every((d) => d.slug === 'bright')).toBeTruthy()
    await ctx.dispose()
  })

  for (const slug of ['bright', 'omni', 'shoply']) {
    test(`${slug} admin sees only their own posts`, async () => {
      const ctx = await loginCtx(tenantCreds(slug, 'admin'))
      const tid = await tenantIdBySlug(ctx, slug)
      const body = (await (await ctx.get('/api/posts?limit=100&depth=0')).json()) as ListResp
      for (const doc of body.docs) {
        expect(relId(doc.tenant)).toBe(String(tid))
      }
      await ctx.dispose()
    })

    test(`${slug} admin sees only their own products`, async () => {
      const ctx = await loginCtx(tenantCreds(slug, 'admin'))
      const tid = await tenantIdBySlug(ctx, slug)
      const body = (await (await ctx.get('/api/products?limit=100&depth=0')).json()) as ListResp
      for (const doc of body.docs) {
        expect(relId(doc.tenant)).toBe(String(tid))
      }
      await ctx.dispose()
    })
  }

  test('a tenant admin cannot update another tenant\'s product', async () => {
    const admin = await loginCtx(CREDENTIALS.superAdmin)
    const shoplyId = await tenantIdBySlug(admin, 'shoply')
    const list = (await (await admin.get(`/api/products?where[tenant][equals]=${shoplyId}&limit=1&depth=0`)).json()) as ListResp
    const product = list.docs[0]
    await admin.dispose()
    expect(product).toBeTruthy()

    const bright = await loginCtx(tenantCreds('bright', 'admin'))
    const res = await bright.patch(`/api/products/${product?.id}`, { data: { title: 'hacked' } })
    expect(res.ok()).toBeFalsy()
    await bright.dispose()
  })

  test('a tenant admin cannot delete another tenant\'s product', async () => {
    const admin = await loginCtx(CREDENTIALS.superAdmin)
    const shoplyId = await tenantIdBySlug(admin, 'shoply')
    const list = (await (await admin.get(`/api/products?where[tenant][equals]=${shoplyId}&limit=1&depth=0`)).json()) as ListResp
    const product = list.docs[0]
    await admin.dispose()

    const bright = await loginCtx(tenantCreds('bright', 'admin'))
    const res = await bright.delete(`/api/products/${product?.id}`)
    expect(res.ok()).toBeFalsy()
    await bright.dispose()
  })

  test('an editor cannot read another tenant\'s post by id', async () => {
    const admin = await loginCtx(CREDENTIALS.superAdmin)
    const omniId = await tenantIdBySlug(admin, 'omni')
    const list = (await (await admin.get(`/api/posts?where[tenant][equals]=${omniId}&limit=1&depth=0`)).json()) as ListResp
    const post = list.docs[0]
    await admin.dispose()

    const editor = await loginCtx(tenantCreds('bright', 'editor'))
    const res = await editor.get(`/api/posts/${post?.id}`)
    expect(res.ok()).toBeFalsy()
    await editor.dispose()
  })

  for (const collection of ['pages', 'posts', 'products'] as const) {
    test(`bright admin cannot create ${collection} for another tenant`, async () => {
      const su = await loginCtx(CREDENTIALS.superAdmin)
      const shoplyId = await tenantIdBySlug(su, 'shoply')
      await su.dispose()

      const bright = await loginCtx(tenantCreds('bright', 'admin'))
      const data: Record<string, unknown> = { title: 'x', slug: `x-${Date.now()}`, tenant: shoplyId, _status: 'draft' }
      if (collection === 'products') {
        data.price = 1
      }
      const res = await bright.post(`/api/${collection}`, { data })
      expect(res.ok()).toBeFalsy()
      await bright.dispose()
    })
  }

  test('cross-tenant content created by super admin still belongs to the target tenant', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const shoplyId = await tenantIdBySlug(ctx, 'shoply')
    const res = await ctx.post('/api/products', {
      data: { title: 'SA product', slug: `sa-prod-${Date.now()}`, price: 9, tenant: shoplyId, _status: 'draft' },
    })
    expect(res.ok()).toBeTruthy()
    const { doc } = (await res.json()) as DocResp
    expect(relId(doc.tenant)).toBe(String(shoplyId))
    await ctx.dispose()
  })
})
