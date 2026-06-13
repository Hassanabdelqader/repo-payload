import { test, expect } from '@playwright/test'

test.describe('Public tenant sites', () => {
  test('platform home loads', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Multi-Tenant Platform' })).toBeVisible()
  })

  test('acme (landing) shows Pages and no Shop', async ({ page }) => {
    await page.goto('/sites/acme')
    await expect(page.getByTestId('tenant-home')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pages' })).toBeVisible()
    await expect(page.getByTestId('shop-link')).toHaveCount(0)
  })

  test('bright (cms) shows a Blog section', async ({ page }) => {
    await page.goto('/sites/bright')
    await expect(page.getByTestId('tenant-home')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Blog' })).toBeVisible()
  })

  test('shoply (ecommerce) shows a Shop link', async ({ page }) => {
    await page.goto('/sites/shoply')
    await expect(page.getByTestId('shop-link')).toBeVisible()
  })

  test('omni (all features) shows Pages, Blog, and Shop', async ({ page }) => {
    await page.goto('/sites/omni')
    await expect(page.getByRole('heading', { name: 'Pages' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Blog' })).toBeVisible()
    await expect(page.getByTestId('shop-link')).toBeVisible()
  })

  test('omni home lists its seeded blog post', async ({ page }) => {
    await page.goto('/sites/omni')
    await expect(page.getByText('Omni Corp launches')).toBeVisible()
  })

  test('suspended tenant home is unavailable', async ({ page }) => {
    await page.goto('/sites/paused')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('deactivated tenant home is unavailable', async ({ page }) => {
    await page.goto('/sites/gone')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('unknown tenant returns 404', async ({ page }) => {
    const res = await page.goto('/sites/does-not-exist')
    expect(res?.status()).toBe(404)
  })

  test('acme published page renders', async ({ page }) => {
    await page.goto('/sites/acme/home')
    await expect(page.getByTestId('tenant-page')).toBeVisible()
  })

  test('shoply shop lists its product', async ({ page }) => {
    await page.goto('/sites/shoply/shop')
    await expect(page.getByTestId('tenant-shop')).toBeVisible()
    await expect(page.getByText('Shoply Starter Kit')).toBeVisible()
  })

  test('acme shop is 404 (no ecommerce)', async ({ page }) => {
    const res = await page.goto('/sites/acme/shop')
    expect(res?.status()).toBe(404)
  })

  test('bright shop is 404 (no ecommerce)', async ({ page }) => {
    const res = await page.goto('/sites/bright/shop')
    expect(res?.status()).toBe(404)
  })

  test('suspended tenant page is unavailable', async ({ page }) => {
    await page.goto('/sites/paused/home')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('suspended tenant shop is unavailable', async ({ page }) => {
    await page.goto('/sites/paused/shop')
    await expect(page.getByTestId('tenant-unavailable')).toBeVisible()
  })

  test('unknown page on an active tenant returns 404', async ({ page }) => {
    const res = await page.goto('/sites/acme/no-such-page')
    expect(res?.status()).toBe(404)
  })
})
