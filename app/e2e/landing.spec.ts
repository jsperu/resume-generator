import { expect, test } from '@playwright/test'

test('la landing Fil expose CTA app, téléchargements et un seul point vermillon', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toBeVisible()
  await expect(heading).toContainText('Remonte le fil de ta carrière, crée le CV parfait')
  const titleHtml = await heading.innerHTML()
  expect(titleHtml.replace(/<[^>]+>/g, '')).not.toMatch(/\.\./)
  expect(titleHtml).toMatch(/landing-title-dot[^>]*>\.</)

  await expect(page.getByText('ATS ready · IA optimisée · Données locales')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Maquette Fil : éditeur et aperçu de CV' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Du vrac au CV net' })).toBeVisible()

  const download = page.getByTestId('landing-download')
  await expect(download).toHaveAttribute('href', '/downloads')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Téléchargements' })).toHaveAttribute(
    'href',
    '/downloads',
  )

  await download.click()
  await expect(page).toHaveURL(/\/downloads/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Télécharger Fil pour macOS')
  const dmgCta = page.getByTestId('downloads-dmg')
  await expect(dmgCta).toBeVisible()
  // Direct .dmg when published; otherwise disabled « bientôt » — never Releases.
  const href = await dmgCta.getAttribute('href')
  if (href) {
    expect(href).toMatch(/\.dmg(\?|$)/i)
  } else {
    await expect(dmgCta).toBeDisabled()
    await expect(dmgCta).toContainText(/bientôt/i)
  }
  await expect(page.getByRole('link', { name: /releases/i })).toHaveCount(0)

  await page.goto('/')
  await page.getByRole('link', { name: 'Ouvrir l’app' }).first().click()
  await expect(page).toHaveURL(/\/app/)
  await page.getByRole('button', { name: 'Accueil', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Remonte le fil de ta carrière, crée le CV parfait')
})
