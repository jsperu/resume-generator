import { describe, expect, it, vi } from 'vitest'
import { resolveLatestDmgUrl } from './github-release'

describe('resolveLatestDmgUrl', () => {
  it('choisit le .dmg de la dernière release publiée', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          tag_name: 'v9.9.9',
          draft: false,
          assets: [
            { name: 'notes.txt', browser_download_url: 'https://example/notes' },
            {
              name: 'Fil_9.9.9_aarch64.dmg',
              browser_download_url: 'https://example/Fil.dmg',
            },
          ],
        },
      ],
    })
    const result = await resolveLatestDmgUrl(fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({
      href: 'https://example/Fil.dmg',
      hasDmg: true,
      tag: 'v9.9.9',
    })
  })

  it('utilise la draft fil-desktop-test si aucun DMG publié', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { tag_name: 'v2.10.0', draft: false, assets: [] },
        {
          tag_name: 'fil-desktop-test',
          draft: true,
          assets: [
            {
              name: 'Fil_2.10.0_aarch64.dmg',
              browser_download_url: 'https://example/draft.dmg',
            },
          ],
        },
      ],
    })
    const result = await resolveLatestDmgUrl(fetchImpl as unknown as typeof fetch)
    expect(result.href).toBe('https://example/draft.dmg')
    expect(result.hasDmg).toBe(true)
    expect(result.tag).toBe('fil-desktop-test')
  })

  it('renvoie null sans asset DMG (pas de repli Releases)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ tag_name: 'v2.10.0', draft: false, assets: [] }],
    })
    const result = await resolveLatestDmgUrl(fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({ href: null, hasDmg: false, tag: null })
  })

  it('renvoie null si l’API échoue (pas de repli Releases)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false })
    const result = await resolveLatestDmgUrl(fetchImpl as unknown as typeof fetch)
    expect(result.href).toBeNull()
    expect(result.hasDmg).toBe(false)
  })
})
