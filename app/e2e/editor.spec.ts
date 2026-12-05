import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

async function openMore(page: Page, label = 'Plus d’actions') {
  await page.getByRole('button', { name: label }).click()
}

async function openMoreSub(page: Page, item: string, label = 'Plus d’actions') {
  await openMore(page, label)
  await page.getByRole('menuitem', { name: item }).hover()
}

async function openFileSub(page: Page, item: string, fileLabel = 'Fichier') {
  await page.getByRole('button', { name: fileLabel, exact: true }).click()
  await page.getByRole('menuitem', { name: item, exact: true }).hover()
}

test('édite l’exemple, refuse un JSON invalide et relit une section', async ({ page }) => {
  await page.route('**/api/ai', async (route) => {
    await route.fulfill({
      json: { enabled: true, mode: 'local', ready: true, provider: 'ollama', code: null },
    })
  })
  let lastInstruction: unknown
  await page.route('**/api/improve', async (route) => {
    const body = route.request().postDataJSON() as { section?: string, data?: { tagline?: string }, instruction?: string }
    lastInstruction = body.instruction
    const proposal = body.section === 'tagline'
      ? { tagline: 'Fictional profile, not a real person' }
      : body.data
    await route.fulfill({
      json: {
        analysis: {
          strengths: ['Clear fictional framing'],
          issues: ['The tagline can be punctuated more clearly'],
          atsGaps: ['Prefer a concise headline'],
          missingMetrics: ['No measurable outcome is stated'],
        },
        proposal,
      },
    })
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app')

  const frame = page.frameLocator('iframe[title="Aperçu du CV"]')
  await expect(frame.getByRole('heading', { level: 1, name: 'Alex Fictive' })).toBeVisible()
  await expect(page.getByLabel('Nom complet')).toHaveValue('Alex Fictive')

  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Aller au formulaire' })).toBeFocused()

  await page.getByLabel('Nom complet').fill('Camille Martin')
  await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()

  const screenshotDir = process.env.SCREENSHOT_DIR
  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true })
    await page.screenshot({ path: path.join(screenshotDir, 'editor-3pane.png'), fullPage: false })
  }

  await page.getByRole('button', { name: 'Expériences', exact: true }).click()
  await page.getByRole('tab', { name: 'Earlier Role' }).click()
  await page.getByRole('button', { name: 'Monter Earlier Role' }).click()
  await expect(frame.locator('h3').first()).toHaveText('Earlier Role')
  await expect(page.getByLabel('Poste', { exact: true })).toHaveValue('Earlier Role')
  await page.getByRole('button', { name: 'Descendre Earlier Role' }).focus()
  await expect(page.getByRole('button', { name: 'Descendre Earlier Role' })).toBeFocused()
  await page.getByRole('button', { name: 'Descendre Earlier Role' }).click()
  await expect(frame.locator('h3').first()).toHaveText('Example Role')

  if (screenshotDir) {
    await page.getByRole('tab', { name: 'Earlier Role' }).click()
    await page.screenshot({ path: path.join(screenshotDir, 'editor-experience-tabs.png'), fullPage: false })
    await page.getByRole('tab', { name: 'Example Role' }).click()
  }

  await page.locator('input[type="file"]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"foo":"bar"}'),
  })
  await expect(page.getByRole('alert')).toContainText('aucune section de CV')
  await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
  await page.getByRole('button', { name: 'Fermer' }).click()

  await page.locator('input[type="file"]').setInputFiles({
    name: 'cv-json-resume.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
      basics: { name: 'Jeanne Importée', label: 'Développeuse', location: { city: 'Lille' } },
      skills: [{ name: 'Front-End', level: 'Expert', keywords: ['Vue.js'] }],
      work: [{ name: 'ACME', position: 'Dev', location: 'Lille', startDate: '2017-01', endDate: '' }],
    })),
  })
  const importDialog = page.getByRole('dialog')
  await expect(importDialog.getByText('Adaptations proposées')).toBeVisible()
  await expect(importDialog.getByText(/tableau JSON Resume converti en 1 catégorie/)).toBeVisible()
  await importDialog.getByRole('button', { name: 'Importer' }).click()
  await expect(frame.getByRole('heading', { level: 1, name: 'Jeanne Importée' })).toBeVisible()
  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
  await page.getByRole('button', { name: 'Fermer' }).click()

  await openMoreSub(page, 'Langue de l’interface')
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await page.getByRole('button', { name: 'File', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'New', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Save', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Duplicate', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Rename', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Delete', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Recent', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Import', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Export', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await openMoreSub(page, 'Interface language', 'More actions')
  await page.getByRole('menuitemradio', { name: 'Français' }).click()
  await page.getByRole('button', { name: 'Fichier', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Nouveau', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Enregistrer', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Dupliquer', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Renommer', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Supprimer', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Récents', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Importer', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Exporter', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Expériences', exact: true }).click()
  await page.getByRole('tab', { name: 'Example Role' }).click()
  await expect(page.getByRole('checkbox', { name: 'Poste en cours' })).toBeChecked()
  await page.getByRole('tab', { name: 'Earlier Role' }).click()
  await expect(page.getByRole('checkbox', { name: 'Poste en cours' })).not.toBeChecked()
  await page.getByRole('button', { name: 'Formation', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Formation en cours' })).not.toBeChecked()

  await openMoreSub(page, 'Couleur d’accent')
  await page.locator('#accent-hex').fill('#b45309')
  await page.locator('#accent-hex').blur()
  await expect.poll(() => frame.locator('.title').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(180, 83, 9)')
  await page.locator('#accent-hex').fill('#059669')
  await page.locator('#accent-hex').blur()
  await expect.poll(() => frame.locator('.title').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(5, 150, 105)')
  await page.keyboard.press('Escape')

  await openMoreSub(page, 'Thème')
  await page.getByRole('menuitemradio', { name: 'Serif' }).click()
  await expect.poll(() => frame.locator('body').getAttribute('class')).toBe('theme-serif')
  await openMoreSub(page, 'Thème')
  await page.getByRole('menuitemradio', { name: 'Classique' }).click()
  await expect.poll(() => frame.locator('body').getAttribute('class')).toBe('theme-classique')

  await page.getByRole('button', { name: 'Profil et contact', exact: true }).click()
  await expect(page.getByLabel('Nom complet')).toHaveValue('Camille Martin')
  await page.locator('#editor').evaluate((el) => { el.scrollTop = 0 })

  if (screenshotDir) {
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('tab', { name: 'Éditer' })).toBeVisible()
    await page.screenshot({ path: path.join(screenshotDir, 'editor-mobile-tabs.png'), fullPage: false })
    await page.getByRole('tab', { name: 'Aperçu' }).click()
    await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
    await page.getByRole('tab', { name: 'Éditer' }).click()
    await expect(page.getByLabel('Nom complet')).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
  } else {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('tab', { name: 'Aperçu' }).click()
    await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
    await page.getByRole('tab', { name: 'Éditer' }).click()
    await expect(page.getByLabel('Nom complet')).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
  }

  await expect(page.getByLabel('Nom complet')).toBeVisible()
  await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
  await page.evaluate(() => {
    const iframe = document.querySelector('iframe')
    if (!iframe?.contentWindow) return
    iframe.contentWindow.print = () => {
      ;(window as Window & { __printed?: boolean }).__printed = true
    }
  })
  await openFileSub(page, 'Exporter')
  await page.getByRole('menuitem', { name: 'Imprimer' }).click()
  await expect.poll(() => page.evaluate(() => (window as Window & { __printed?: boolean }).__printed)).toBe(true)

  const downloadPromise = page.waitForEvent('download')
  await openFileSub(page, 'Exporter')
  await page.getByRole('menuitem', { name: 'Exporter en PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('cv.pdf')

  const htmlDownloadPromise = page.waitForEvent('download')
  await openFileSub(page, 'Exporter')
  await page.getByRole('menuitem', { name: 'Exporter HTML' }).click()
  expect((await htmlDownloadPromise).suggestedFilename()).toBe('cv.html')

  const markdownDownloadPromise = page.waitForEvent('download')
  await openFileSub(page, 'Exporter')
  await page.getByRole('menuitem', { name: 'Exporter en Markdown' }).click()
  expect((await markdownDownloadPromise).suggestedFilename()).toBe('cv.md')

  await page.getByRole('button', { name: 'Accroche', exact: true }).click()
  await page.getByRole('button', { name: 'Améliorer avec l’IA' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('No measurable outcome is stated')).toBeVisible()
  expect(lastInstruction).toBeUndefined()
  await expect(dialog.getByRole('textbox', { name: 'Consigne optionnelle' })).toHaveValue('')
  if (screenshotDir) {
    await page.screenshot({ path: path.join(screenshotDir, 'editor-ai-diff.png'), fullPage: false })
  }
  const tagline = page.getByRole('textbox', { name: 'Accroche', exact: true })
  await dialog.getByRole('button', { name: 'Refuser' }).click()
  await expect(tagline).toHaveValue('Fictional profile — not a real person')

  await page.getByRole('button', { name: 'Améliorer avec l’IA' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Accepter' }).click()
  await expect(tagline).toHaveValue('Fictional profile, not a real person')
  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(tagline).toHaveValue('Fictional profile — not a real person')
})

test('la consigne optionnelle est envoyée à /api/improve', async ({ page }) => {
  let received: unknown
  await page.route('**/api/ai', async (route) => {
    await route.fulfill({
      json: { enabled: true, mode: 'local', ready: true, provider: 'ollama', code: null },
    })
  })
  await page.route('**/api/improve', async (route) => {
    const body = route.request().postDataJSON() as { instruction?: string }
    received = body.instruction
    await route.fulfill({
      json: {
        analysis: { strengths: ['Accroche fictive'], issues: [], atsGaps: [], missingMetrics: [] },
        proposal: { tagline: 'Accroche retravaillée' },
      },
    })
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app')

  await page.getByRole('button', { name: 'Accroche', exact: true }).click()
  await page.getByRole('button', { name: /consigne/i }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'Consigne optionnelle' }).fill('Raccourcis au maximum')
  await dialog.getByRole('button', { name: 'Lancer la relecture' }).click()
  await expect(dialog.getByText('Modifications proposées')).toBeVisible()
  expect(received).toBe('Raccourcis au maximum')
})
