import { test, expect, request } from '@playwright/test'

import { BASE_URL, CREDENTIALS, loginCtx } from './helpers'
import type { ListResp, MeResp } from './helpers'

test.describe('API contract', () => {
  test('GraphQL endpoint is disabled', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/graphql', { data: { query: '{ Tenants { docs { id } } }' } })
    expect(res.status()).toBeGreaterThanOrEqual(400)
    await ctx.dispose()
  })

  test('GraphQL playground is disabled', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.get('/api/graphql-playground')
    expect(res.status()).toBeGreaterThanOrEqual(400)
    await ctx.dispose()
  })

  test('unauthenticated /me returns no user', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const me = (await (await ctx.get('/api/users/me')).json()) as MeResp
    expect(me.user).toBeFalsy()
    await ctx.dispose()
  })

  test('anonymous reads of posts are empty (access-scoped)', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const body = (await (await ctx.get('/api/posts')).json()) as Partial<ListResp>
    expect(body.docs?.length ?? 0).toBe(0)
    await ctx.dispose()
  })

  test('anonymous reads of tenants are empty (access-scoped)', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const body = (await (await ctx.get('/api/tenants')).json()) as Partial<ListResp>
    expect(body.docs?.length ?? 0).toBe(0)
    await ctx.dispose()
  })

  test('anonymous cannot create a post', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/posts', { data: { title: 'x', slug: 'x' } })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('pagination caps docs and reports totals', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const body = (await (await ctx.get('/api/users?limit=2')).json()) as ListResp
    expect(body.docs.length).toBeLessThanOrEqual(2)
    expect(body.limit).toBe(2)
    expect(body.totalDocs).toBeGreaterThanOrEqual(13)
    await ctx.dispose()
  })

  test('super admin reads at least the 6 seeded tenants', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const body = (await (await ctx.get('/api/tenants?limit=100')).json()) as ListResp
    expect(body.totalDocs).toBeGreaterThanOrEqual(6)
    await ctx.dispose()
  })

  test('media is publicly readable', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.get('/api/media')
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })

  test('platform home responds 200', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.get('/')
    expect(res.ok()).toBeTruthy()
    await ctx.dispose()
  })
})
