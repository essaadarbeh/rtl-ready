import { audit, cleanup } from './audit.js'

;(globalThis as unknown as { __rtlReady: unknown }).__rtlReady = { audit, cleanup }
