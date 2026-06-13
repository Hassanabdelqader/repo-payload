import { test, expect } from '@playwright/test'

import { CREDENTIALS, PASSWORD, loginCtx, tenantIdBySlug } from './helpers'

test.describe('Role-based access', () => {
  test('an editor cannot create users', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightEditor)
    const res = await ctx.post('/api/users', {
      data: { email: `nope-${Date.now()}@platform.test`, password: PASSWORD, tenants: [] },
    })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('a tenant admin can create a user within their tenant', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightAdmin)
    const brightId = await tenantIdBySlug(ctx, 'bright')
    const res = await ctx.post('/api/users', {
      data: {
        email: `new-editor-${Date.now()}@platform.test`,
        password: PASSWORD,
        tenants: [{ tenant: brightId, roles: ['editor'] }],
      },
    })
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })

  test('an editor can create content', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightEditor)
    const res = await ctx.post('/api/posts', {
      data: { title: 'Editor post', slug: `editor-post-${Date.now()}`, _status: 'draft' },
    })
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })

  test('a non-super-admin cannot grant themselves the global super-admin role', async () => {
    const ctx = await loginCtx(CREDENTIALS.brightAdmin)
    // Find own user id.
    const me = await (await ctx.get('/api/users/me')).json()
    const userId = (me as { user: { id: number | string } }).user.id
    const res = await ctx.patch(`/api/users/${userId}`, { data: { roles: ['super-admin'] } })
    // Either the request is rejected, or the role is silently stripped by field access.
    if (res.ok()) {
      const refreshed = await (await ctx.get('/api/users/me')).json()
      const roles = (refreshed as { user: { roles?: string[] } }).user.roles ?? []
      expect(roles).not.toContain('super-admin')
    } else {
      expect(res.ok()).toBeFalsy()
    }
    await ctx.dispose()
  })
})
