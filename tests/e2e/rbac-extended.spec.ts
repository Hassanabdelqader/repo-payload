import { test, expect } from '@playwright/test'

import { CREDENTIALS, PASSWORD, loginCtx, tenantCreds, tenantIdBySlug } from './helpers'
import type { DocResp, ListResp, MeResp } from './helpers'

test.describe('RBAC (extended)', () => {
  test('super admin can read all users', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const body = (await (await ctx.get('/api/users?limit=200')).json()) as ListResp
    expect(body.totalDocs).toBeGreaterThanOrEqual(13)
    await ctx.dispose()
  })

  test('super admin can create a user with the super-admin role', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const res = await ctx.post('/api/users', {
      data: { email: `su-${Date.now()}@platform.test`, password: PASSWORD, roles: ['super-admin'] },
    })
    expect(res.ok()).toBeTruthy()
    const { doc } = (await res.json()) as DocResp
    expect(doc.roles ?? []).toContain('super-admin')
    await ctx.dispose()
  })

  test('a tenant admin cannot grant the global super-admin role', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'admin'))
    const brightId = await tenantIdBySlug(ctx, 'bright')
    const res = await ctx.post('/api/users', {
      data: {
        email: `esc-${Date.now()}@platform.test`,
        password: PASSWORD,
        roles: ['super-admin'],
        tenants: [{ tenant: brightId, roles: ['editor'] }],
      },
    })
    if (res.ok()) {
      const { doc } = (await res.json()) as DocResp
      expect(doc.roles ?? []).not.toContain('super-admin')
    } else {
      expect(res.ok()).toBeFalsy()
    }
    await ctx.dispose()
  })

  test('a tenant admin only sees users from their own tenant', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'admin'))
    const body = (await (await ctx.get('/api/users?limit=200&depth=1')).json()) as ListResp
    for (const user of body.docs) {
      const slugs = (user.tenants ?? []).map((m) => (typeof m.tenant === 'object' ? m.tenant.slug : undefined))
      expect(slugs).toContain('bright')
    }
    await ctx.dispose()
  })

  test('an editor cannot delete a user', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'editor'))
    const me = (await (await ctx.get('/api/users/me')).json()) as MeResp
    const res = await ctx.delete(`/api/users/${me.user?.id}`)
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('an editor can read their own profile', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'editor'))
    const me = (await (await ctx.get('/api/users/me')).json()) as MeResp
    expect(me.user?.email).toBe(tenantCreds('bright', 'editor').email)
    await ctx.dispose()
  })

  test('a tenant admin can read their own tenant users', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'admin'))
    const body = (await (await ctx.get('/api/users?limit=200')).json()) as ListResp
    expect(body.totalDocs).toBeGreaterThanOrEqual(2)
    await ctx.dispose()
  })

  test('an editor cannot create a tenant', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'editor'))
    const res = await ctx.post('/api/tenants', {
      data: { name: 'Nope', slug: `nope-${Date.now()}`, status: 'active', features: ['cms'] },
    })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('a tenant admin cannot change their tenant status', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'admin'))
    const brightId = await tenantIdBySlug(ctx, 'bright')
    const res = await ctx.patch(`/api/tenants/${brightId}`, { data: { status: 'suspended' } })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('an editor cannot update a tenant', async () => {
    const ctx = await loginCtx(tenantCreds('bright', 'editor'))
    const brightId = await tenantIdBySlug(ctx, 'bright')
    const res = await ctx.patch(`/api/tenants/${brightId}`, { data: { name: 'hacked' } })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('super admin can delete a user', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const created = await ctx.post('/api/users', {
      data: { email: `del-${Date.now()}@platform.test`, password: PASSWORD },
    })
    const { doc } = (await created.json()) as DocResp
    const res = await ctx.delete(`/api/users/${doc.id}`)
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })

  test('super admin can rename a tenant', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const acmeId = await tenantIdBySlug(ctx, 'acme')
    const res = await ctx.patch(`/api/tenants/${acmeId}`, { data: { name: 'Acme Landing' } })
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })
})
