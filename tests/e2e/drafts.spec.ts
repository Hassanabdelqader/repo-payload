import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx, tenantIdBySlug } from './helpers'
import type { DocResp, ListResp } from './helpers'

test.describe('Drafts & publishing', () => {
  test('a draft page is excluded from published queries', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const omniId = await tenantIdBySlug(ctx, 'omni')
    const slug = `draft-${Date.now()}`
    const created = await ctx.post('/api/pages', {
      data: { title: 'Draft', slug, tenant: omniId, _status: 'draft' },
    })
    const { doc } = (await created.json()) as DocResp

    const published = (await (
      await ctx.get(`/api/pages?where[slug][equals]=${slug}&where[_status][equals]=published`)
    ).json()) as ListResp
    expect(published.totalDocs).toBe(0)

    await ctx.delete(`/api/pages/${doc.id}`)
    await ctx.dispose()
  })

  test('a draft page is visible to an admin via draft=true', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const omniId = await tenantIdBySlug(ctx, 'omni')
    const slug = `draft-${Date.now()}`
    const created = await ctx.post('/api/pages', {
      data: { title: 'Draft', slug, tenant: omniId, _status: 'draft' },
    })
    const { doc } = (await created.json()) as DocResp

    const all = (await (await ctx.get(`/api/pages?where[slug][equals]=${slug}&draft=true`)).json()) as ListResp
    expect(all.totalDocs).toBeGreaterThanOrEqual(1)

    await ctx.delete(`/api/pages/${doc.id}`)
    await ctx.dispose()
  })

  test('publishing a draft makes it appear in published queries', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const omniId = await tenantIdBySlug(ctx, 'omni')
    const slug = `pub-${Date.now()}`
    const created = await ctx.post('/api/pages', {
      data: { title: 'To publish', slug, tenant: omniId, _status: 'draft' },
    })
    const { doc } = (await created.json()) as DocResp

    await ctx.patch(`/api/pages/${doc.id}`, { data: { _status: 'published' } })
    const published = (await (
      await ctx.get(`/api/pages?where[slug][equals]=${slug}&where[_status][equals]=published`)
    ).json()) as ListResp
    expect(published.totalDocs).toBe(1)

    await ctx.delete(`/api/pages/${doc.id}`)
    await ctx.dispose()
  })

  test('a draft page does not render on the public tenant site', async ({ page }) => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const acmeId = await tenantIdBySlug(ctx, 'acme')
    const slug = `hidden-${Date.now()}`
    const created = await ctx.post('/api/pages', {
      data: { title: 'Hidden', slug, tenant: acmeId, _status: 'draft' },
    })
    const { doc } = (await created.json()) as DocResp

    const res = await page.goto(`/sites/acme/${slug}`)
    expect(res?.status()).toBe(404)

    await ctx.delete(`/api/pages/${doc.id}`)
    await ctx.dispose()
  })
})
