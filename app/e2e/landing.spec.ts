import { expect, test } from '@playwright/test'

test('la landing Fil expose CTA app, releases et un seul point vermillon', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toBeVisible()
  await expect(heading).toContainText('Remonte le fil de ta carrière, construit un CV parfait')
  const titleHtml = await heading.innerHTML()
  expect(titleHtml.replace(/<[^>]+>/g, '')).not.toMatch(/\.\./)
  expect(titleHtml).toMatch(/landing-title-dot[^>]*>\.</)

  await expect(page.getByText('ATS ready · IA optimisée · Données locales')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Maquette Fil : éditeur et aperçu de CV' })).toBeVisible()

  const releases = page.getByRole('link', { name: 'Téléchargements' })
  await expect(releases).toHaveAttribute('href', 'https://github.com/jsperu/resume-generator/releases')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Releases' })).toHaveAttribute(
    'href',
    'https://github.com/jsperu/resume-generator/releases',
  )

  await page.getByRole('link', { name: 'Ouvrir l’app' }).first().click()
  await expect(page).toHaveURL(/\/app/)
  await page.getByRole('button', { name: 'Accueil', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Remonte le fil de ta carrière, construit un CV parfait')
})
