import { invoke } from '@tauri-apps/api/core'

export interface RuntimeInfo {
  shell: string
  version: string
  sidecar: boolean
  sidecarUrl: string | null
}

function isTauriShell(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

/** Commande Rust `runtime_info` — no-op hors app desktop Tauri. */
export async function fetchRuntimeInfo(): Promise<RuntimeInfo | null> {
  if (!isTauriShell()) return null
  try {
    return await invoke<RuntimeInfo>('runtime_info')
  } catch {
    return null
  }
}
