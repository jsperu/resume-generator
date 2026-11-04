/**
 * Transport HTTP — web local, VPS, et coquille Tauri en mode sidecar
 * (Vite proxy ou même origine que server/index.js).
 *
 * Les implémentations restent dans `@/api/client` pour garder un diff minimal ;
 * ce module expose le contrat Transport pour les futures coquilles.
 */
import type { Transport } from './transport'
import * as httpClient from '@/api/client'

export const httpTransport: Transport = {
  fetchExample: httpClient.fetchExample,
  validate: httpClient.validateResume,
  adaptResume: httpClient.adaptResume,
  adaptText: httpClient.adaptText,
  preview: httpClient.previewResume,
  fetchAiStatus: httpClient.fetchAiStatus,
  improveSection: httpClient.improveSection,
  requestDocument: httpClient.requestDocument,
  requestPdf: httpClient.requestPdf,
}
