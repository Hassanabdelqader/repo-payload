import { test, expect, request } from '@playwright/test'

import { BASE_URL, CREDENTIALS, PASSWORD, loginCtx, tenantCreds } from './helpers'
import type { MeResp } from './helpers'

test.describe('Authentication', () => {
  test('super admin can log in (API)', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    await ctx.dispose()
  })

  test('super admin /me reports the super-admin role', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const me = (await (await ctx.get('/api/users/me')).json()) as MeResp
    expect(me.user?.roles ?? []).toContain('super-admin')
    await ctx.dispose()
  })

  for (const slug of ['acme', 'bright', 'shoply', 'omni']) {
    test(`active tenant admin can log in: ${slug}`, async () => {
      const ctx = await loginCtx(tenantCreds(slug, 'admin'))
      await ctx.dispose()
    })

    test(`active tenant editor can log in: ${slug}`, async () => {
      const ctx = await loginCtx(tenantCreds(slug, 'editor'))
      await ctx.dispose()
    })
  }

  test('wrong password is rejected', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/users/login', {
      data: { email: CREDENTIALS.superAdmin.email, password: 'definitely-wrong' },
    })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('nonexistent user is rejected', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/users/login', {
      data: { email: 'nobody@platform.test', password: PASSWORD },
    })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  for (const slug of ['paused', 'gone']) {
    test(`non-active tenant admin cannot log in: ${slug}`, async () => {
      const ctx = await request.newContext({ baseURL: BASE_URL })
      const res = await ctx.post('/api/users/login', { data: tenantCreds(slug, 'admin') })
      expect(res.ok()).toBeFalsy()
      await ctx.dispose()
    })

    test(`non-active tenant editor cannot log in: ${slug}`, async () => {
      const ctx = await request.newContext({ baseURL: BASE_URL })
      const res = await ctx.post('/api/users/login', { data: tenantCreds(slug, 'editor') })
      expect(res.ok()).toBeFalsy()
      await ctx.dispose()
    })
  }

  test('logout invalidates the session', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const before = (await (await ctx.get('/api/users/me')).json()) as MeResp
    expect(before.user?.email).toBe(CREDENTIALS.superAdmin.email)
    await ctx.post('/api/users/logout')
    const after = (await (await ctx.get('/api/users/me')).json()) as MeResp
    expect(after.user).toBeFalsy()
    await ctx.dispose()
  })
})
