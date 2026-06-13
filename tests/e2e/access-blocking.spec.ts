import { test, expect, request } from '@playwright/test'

import { BASE_URL, CREDENTIALS } from './helpers'

test.describe('Access blocking for suspended/deactivated tenants', () => {
  test('suspended tenant admin cannot log in', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/users/login', { data: CREDENTIALS.pausedAdmin })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('deactivated tenant admin cannot log in', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL })
    const res = await ctx.post('/api/users/login', { data: CREDENTIALS.goneAdmin })
    expect(res.ok()).toBeFalsy()
    await ctx.dispose()
  })

  test('suspended tenant public site is unavailable', async ({ page }) => {
    await page.goto('/sites/paused')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('deactivated tenant public site is unavailable', async ({ page }) => {
    await page.goto('/sites/gone')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('active tenant public site loads', async ({ page }) => {
    await page.goto('/sites/bright')
    await expect(page.getByTestId('tenant-home')).toBeVisible()
  })
})
