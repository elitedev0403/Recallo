import { contextBridge, ipcRenderer } from 'electron'
import { bridgeMethods, channelFor } from '../bridge'

contextBridge.exposeInMainWorld(
  'recallo',
  Object.fromEntries(
    bridgeMethods.map((method) => [
      method,
      (...args: unknown[]) => ipcRenderer.invoke(channelFor(method), ...args)
    ])
  )
)
