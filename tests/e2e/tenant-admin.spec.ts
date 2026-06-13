import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx, loginUI, tenantIdBySlug } from './helpers'

type PostDoc = { id: number | string; tenant: number | string | { id: number | string } }

const tenantId = (value: PostDoc['tenant']): string =>
  String(typeof value === 'object' ? value.id : value)

test.describe('Tenant admin', () => {
  test('can log into the admin panel', async ({ page }) => {
    await loginUI(page, CREDENTIALS.brightAdmin)
    await expect(page).toHaveURL(/\/admin(\/|$)/)
  })

  test('can create content in their own tenant space', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightAdmin)
    const brightId = await tenantIdBySlug(ctx, 'bright')

    const res = await ctx.post('/api/posts', {
      data: { title: 'Admin-created post', slug: 'admin-created-post', _status: 'draft' },
    })
    expect(res.ok()).toBeTruthy()

    const { doc } = (await res.json()) as { doc: PostDoc }
    // Tenant was auto-assigned to the admin's own tenant.
    expect(tenantId(doc.tenant)).toBe(String(brightId))
    await ctx.dispose()
  })
})
