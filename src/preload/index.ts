import { contextBridge, ipcRenderer } from 'electron'
import { bridgeMethods, changedChannel, channelFor } from '../bridge'

contextBridge.exposeInMainWorld('recallo', {
  ...Object.fromEntries(
    bridgeMethods.map((method) => [
      method,
      (...args: unknown[]) => ipcRenderer.invoke(channelFor(method), ...args)
    ])
  ),
  onChanged(callback: () => void) {
    const listener = () => callback()
    ipcRenderer.on(changedChannel, listener)
    return () => ipcRenderer.off(changedChannel, listener)
  }
})
