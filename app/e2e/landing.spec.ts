import { expect, test } from '@playwright/test'

test('la landing Fil expose les CTA app sans liens releases morts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Remonte le fil de ta carrière, construit un CV parfait.' })).toBeVisible()
  await expect(page.getByText('ATS ready · IA optimisée · Données locales')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Maquette Fil : éditeur et aperçu de CV' })).toBeVisible()
  await expect(page.getByText('Desktop bientôt').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Releases' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Téléchargements' })).toHaveCount(0)
  await expect(page.locator('a[href*="github.com"][href*="/releases"]')).toHaveCount(0)

  await page.getByRole('link', { name: 'Ouvrir l’app' }).first().click()
  await expect(page).toHaveURL(/\/app/)
  await page.getByRole('button', { name: 'Accueil', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Remonte le fil de ta carrière, construit un CV parfait' })).toBeVisible()
})
