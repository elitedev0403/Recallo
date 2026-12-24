import type { Bridge } from '../../bridge'

declare global {
  interface Window {
    recallo: Bridge
  }
}
