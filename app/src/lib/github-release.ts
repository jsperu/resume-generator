/**
 * Résolution du DMG macOS Fil (API GitHub Releases).
 * Contrat produit : la landing CTA mène à `/downloads` ; le bouton
 * primaire y est un lien `.dmg` direct (sinon « bientôt », jamais Releases).
 */

export const GITHUB_REPO = 'jsperu/resume-generator'
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`

type GhAsset = {
  name?: string
  browser_download_url?: string
  content_type?: string
}

type GhRelease = {
  tag_name?: string
  draft?: boolean
  assets?: GhAsset[]
  html_url?: string
}

function pickDmgAsset(assets: GhAsset[] | undefined): string | null {
  if (!assets?.length) return null
  const dmg = assets.find((asset) => /\.dmg$/i.test(asset.name || ''))
  return dmg?.browser_download_url || null
}

/**
 * Résout l’URL du dernier `.dmg` publié (ou draft `fil-desktop-test`).
 * Sans asset DMG : `href` null — jamais de repli vers la page Releases.
 */
export async function resolveLatestDmgUrl(
  fetchImpl: typeof fetch = fetch,
): Promise<{ href: string | null; hasDmg: boolean; tag: string | null }> {
  try {
    const res = await fetchImpl(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=10`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    )
    if (!res.ok) {
      return { href: null, hasDmg: false, tag: null }
    }
    const releases = (await res.json()) as GhRelease[]
    const published = releases.filter((r) => !r.draft)
    for (const release of published) {
      const href = pickDmgAsset(release.assets)
      if (href) {
        return { href, hasDmg: true, tag: release.tag_name || null }
      }
    }
    // Draft de test desktop (workflow_dispatch) si aucune release sémantique n’a encore de DMG.
    const draft = releases.find((r) => r.draft && r.tag_name === 'fil-desktop-test')
    const draftDmg = pickDmgAsset(draft?.assets)
    if (draftDmg) {
      return { href: draftDmg, hasDmg: true, tag: 'fil-desktop-test' }
    }
  } catch {
    // réseau / CORS → pas de DMG
  }
  return { href: null, hasDmg: false, tag: null }
}
