import { test, expect } from '@playwright/test'

import { CREDENTIALS, loginUI } from './helpers'

test.describe('Global admin', () => {
  test('can log in and reach the admin dashboard', async ({ page }) => {
    await loginUI(page, CREDENTIALS.superAdmin)
    await expect(page).toHaveURL(/\/admin(\/|$)/)
    // The Tenants collection is the global admin's tenant-management dashboard.
    await expect(page.getByRole('link', { name: 'Tenants' }).first()).toBeVisible()
  })

  test('can see all tenants in the dashboard', async ({ page }) => {
    await loginUI(page, CREDENTIALS.superAdmin)
    await page.goto('/admin/collections/tenants')
    // Target the row links exactly (the tenant name is rendered as a link), so we
    // don't accidentally match the lowercase slug cell with a substring search.
    for (const name of ['Acme Landing', 'Shoply', 'Omni Corp', 'Paused Co', 'Gone Inc']) {
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible()
    }
  })
})
