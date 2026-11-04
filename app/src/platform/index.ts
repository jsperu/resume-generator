import { httpTransport } from './http'
import type { Transport } from './transport'

export type { Transport } from './transport'

/** Détection légère Tauri 2 (sans dépendance runtime obligatoire dans le bundle web). */
export function isTauriShell(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

/**
 * Transport actif. Aujourd’hui : HTTP partout (web + Tauri sidecar).
 * Plus tard : adaptateur invoke() si on retire le serveur embarqué.
 */
export const transport: Transport = httpTransport
