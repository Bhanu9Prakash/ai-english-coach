import { localProvider } from './local'
import { remoteProvider } from './remote'
import type { AiProvider } from './provider'

/**
 * The single place the product decides which brain it is using.
 * Everything else depends on the interface.
 */
export const ai: AiProvider = import.meta.env.VITE_AI_ENDPOINT ? remoteProvider : localProvider

export * from './provider'
