import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

test('édite l’exemple, refuse un JSON invalide et exporte le PDF', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Aller au formulaire' })).toBeFocused()

  const frame = page.frameLocator('iframe[title="Aperçu du CV"]')
  await expect(frame.getByRole('heading', { level: 1, name: 'Alex Fictive' })).toBeVisible()
  await expect(page.getByLabel('Nom complet')).toHaveValue('Alex Fictive')

  await page.getByLabel('Nom complet').fill('Camille Martin')
  await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()

  await page.getByRole('button', { name: 'Monter Earlier Role' }).click()
  await expect(frame.locator('h3').first()).toHaveText('Earlier Role')
  await expect(page.getByLabel('Poste').first()).toHaveValue('Earlier Role')
  await page.getByRole('button', { name: 'Descendre Earlier Role' }).focus()
  await expect(page.getByRole('button', { name: 'Descendre Earlier Role' })).toBeFocused()
  await page.getByRole('button', { name: 'Descendre Earlier Role' }).click()
  await expect(frame.locator('h3').first()).toHaveText('Example Role')

  await page.locator('input[type="file"]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"basics":{"name":"Nope"}}'),
  })
  await expect(page.getByRole('alert')).toContainText('basics.label')
  await expect(page.getByLabel('Nom complet')).toHaveValue('Camille Martin')
  await page.getByRole('button', { name: 'Fermer' }).click()

  await page.getByLabel('Langue du CV').selectOption('en')
  await expect(frame.getByRole('heading', { level: 2, name: 'Skills', exact: true })).toBeVisible()
  await page.getByLabel('Langue du CV').selectOption('fr')
  await expect(frame.getByRole('heading', { level: 2, name: 'Compétences', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByRole('button', { name: 'New', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'FR', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Nouveau', exact: true })).toBeVisible()

  await expect(page.getByRole('checkbox', { name: 'Poste en cours' }).first()).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Poste en cours' }).nth(1)).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Formation en cours' })).not.toBeChecked()

  await page.locator('#accent-hex').fill('#b45309')
  await page.locator('#accent-hex').blur()
  await expect.poll(() => frame.locator('.title').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(180, 83, 9)')
  await page.locator('#accent-hex').fill('#059669')
  await page.locator('#accent-hex').blur()
  await expect.poll(() => frame.locator('.title').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(5, 150, 105)')

  await page.locator('#editor').evaluate((el) => { el.scrollTop = 0 })
  await page.evaluate(() => window.scrollTo(0, 0))

  const screenshotDir = process.env.SCREENSHOT_DIR
  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true })
    await page.screenshot({ path: path.join(screenshotDir, 'editor-desktop.png'), fullPage: false })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.join(screenshotDir, 'editor-mobile.png'), fullPage: false })
    await page.getByRole('button', { name: 'Aperçu', pressed: false }).click()
    await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
    await page.screenshot({ path: path.join(screenshotDir, 'editor-mobile-preview.png'), fullPage: false })
    await page.getByRole('button', { name: 'Éditer', pressed: false }).click()
    await expect(page.getByLabel('Nom complet')).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
  } else {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Aperçu', pressed: false }).click()
    await expect(frame.getByRole('heading', { level: 1, name: 'Camille Martin' })).toBeVisible()
    await page.getByRole('button', { name: 'Éditer', pressed: false }).click()
    await expect(page.getByLabel('Nom complet')).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
  }

  await page.evaluate(() => {
    const iframe = document.querySelector('iframe')
    if (!iframe?.contentWindow) return
    iframe.contentWindow.print = () => {
      ;(window as Window & { __printed?: boolean }).__printed = true
    }
  })
  await page.getByRole('button', { name: 'Imprimer' }).click()
  await expect.poll(() => page.evaluate(() => (window as Window & { __printed?: boolean }).__printed)).toBe(true)

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('cv.pdf')
})
