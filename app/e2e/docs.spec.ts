import { expect, test } from '@playwright/test'

test('docs et changelog sont accessibles depuis la landing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  await page.getByRole('navigation').getByRole('link', { name: 'Docs', exact: true }).click()
  await expect(page).toHaveURL(/\/docs/)
  await expect(page.getByRole('heading', { level: 1, name: 'Guide Fil' })).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Changelog', exact: true }).click()
  await expect(page).toHaveURL(/\/changelog/)
  await expect(page.getByRole('heading', { level: 1, name: 'Changelog' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '2.10.0' })).toBeVisible()
})
