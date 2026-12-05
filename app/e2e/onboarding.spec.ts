import { expect, test } from '@playwright/test'

const markdown = `# Jeanne Markdown

Développeuse — Lille
jeanne@example.com

## Expériences

### Développeuse — ACME
Mars 2020 - Présent
- Refonte d’un design system

## Compétences

- Front : Vue, TypeScript
`

test('l’accueil importe un Markdown et permet de reprendre le CV', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app')
  await page.getByRole('button', { name: 'Accueil', exact: true }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Tire le fil de ta carrière, resume-là par un CV parfait' })).toBeVisible()
  await page.getByRole('button', { name: 'Formulaire' }).click()
  await expect(page.getByText('Qu’est-ce que JSON Resume ?')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Documentation JSON Resume' })).toHaveAttribute('href', 'https://jsonresume.org')

  await page.locator('input[type="file"]').setInputFiles({
    name: 'cv.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(markdown),
  })

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Adaptations proposées')).toBeVisible()
  await expect(dialog.getByText(/Texte Markdown analysé/)).toBeVisible()
  await expect(dialog.getByText(/Sections reconnues/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Importer' }).click()

  const frame = page.frameLocator('iframe[title="Aperçu du CV"]')
  await expect(frame.getByRole('heading', { level: 1, name: 'Jeanne Markdown' })).toBeVisible()
  await expect(page.getByLabel('Nom complet')).toHaveValue('Jeanne Markdown')

  await page.getByRole('button', { name: 'Fichier' }).click()
  await page.getByRole('menuitem', { name: 'Accueil', exact: true }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Tire le fil de ta carrière, resume-là par un CV parfait' })).toBeVisible()
  await page.getByRole('button', { name: 'Formulaire' }).click()
  await expect(page.getByText('Reprendre un CV')).toBeVisible()
  await page.getByRole('button', { name: 'Jeanne Markdown' }).click()
  await expect(frame.getByRole('heading', { level: 1, name: 'Jeanne Markdown' })).toBeVisible()
})
