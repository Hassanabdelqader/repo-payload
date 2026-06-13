import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginCtx } from './helpers'

type TenantDoc = { id: number | string; status: string }

test.describe('Tenant lifecycle (global admin)', () => {
  test('create, suspend, activate, and deactivate a tenant', async () => {
    const ctx = await loginCtx(CREDENTIALS.superAdmin)
    const slug = 'lifecycle-co'

    // Clean any leftover from a previous run.
    const existing = await ctx.get(`/api/tenants?where[slug][equals]=${slug}&limit=1`)
    const existingBody = (await existing.json()) as { docs: TenantDoc[] }
    if (existingBody.docs[0]) {
      await ctx.delete(`/api/tenants/${existingBody.docs[0].id}`)
    }

    // Create
    const created = await ctx.post('/api/tenants', {
      data: { name: 'Lifecycle Co', slug, status: 'active', features: ['landing'] },
    })
    expect(created.ok()).toBeTruthy()
    const { doc } = (await created.json()) as { doc: TenantDoc }
    expect(doc.status).toBe('active')
    const id = doc.id

    // Suspend -> Activate -> Deactivate
    for (const status of ['suspended', 'active', 'deactivated'] as const) {
      const res = await ctx.patch(`/api/tenants/${id}`, { data: { status } })
      expect(res.ok()).toBeTruthy()
      const body = (await res.json()) as { doc: TenantDoc }
      expect(body.doc.status).toBe(status)
    }

    // Cleanup
    await ctx.delete(`/api/tenants/${id}`)
    await ctx.dispose()
  })
})
