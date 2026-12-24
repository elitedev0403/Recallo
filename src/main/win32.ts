import koffi from 'koffi'
import { wait } from './wait'

/** The few Windows functions Recallo needs that Electron does not offer. */

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')

const OpenClipboard = user32.func('bool __stdcall OpenClipboard(void *owner)')
const CloseClipboard = user32.func('bool __stdcall CloseClipboard()')
const EmptyClipboard = user32.func('bool __stdcall EmptyClipboard()')
const EnumClipboardFormats = user32.func('uint32 __stdcall EnumClipboardFormats(uint32 previous)')
const GetClipboardFormatNameW = user32.func(
  'int __stdcall GetClipboardFormatNameW(uint32 format, void *name, int length)'
)
const GetClipboardData = user32.func('void * __stdcall GetClipboardData(uint32 format)')
const SetClipboardData = user32.func('void * __stdcall SetClipboardData(uint32 format, void *data)')
const RegisterClipboardFormatW = user32.func(
  'uint32 __stdcall RegisterClipboardFormatW(str16 name)'
)
const GetClipboardSequenceNumber = user32.func('uint32 __stdcall GetClipboardSequenceNumber()')
const CreateWindowExW = user32.func(
  `void * __stdcall CreateWindowExW(uint32 exStyle, str16 className, str16 name, uint32 style,
   int x, int y, int width, int height, intptr parent, void *menu, void *instance, void *param)`
)
const GetAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int key)')
const keybd_event = user32.func(
  'void __stdcall keybd_event(uint8 key, uint8 scan, uint32 flags, uintptr extra)'
)
const GetForegroundWindow = user32.func('void * __stdcall GetForegroundWindow()')
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(void *window)')
const GetClassNameW = user32.func('int __stdcall GetClassNameW(void *window, void *name, int length)')

const GlobalAlloc = kernel32.func('void * __stdcall GlobalAlloc(uint32 flags, size_t size)')
const GlobalFree = kernel32.func('void * __stdcall GlobalFree(void *memory)')
const GlobalLock = kernel32.func('void * __stdcall GlobalLock(void *memory)')
const GlobalUnlock = kernel32.func('bool __stdcall GlobalUnlock(void *memory)')
const GlobalSize = kernel32.func('size_t __stdcall GlobalSize(void *memory)')
const RtlMoveMemory = kernel32.func(
  'void __stdcall RtlMoveMemory(void *destination, void *source, size_t size)'
)

// --- Windows ---

/** The window the user is working in, or null if there is none. */
export const activeWindow = (): unknown => GetForegroundWindow()

export function activateWindow(window: unknown): void {
  if (window) SetForegroundWindow(window)
}

// --- Clipboard ---

export type ClipboardContents = { format: number; data: Buffer }[]

const UNICODE_TEXT = 13
const MOVEABLE_MEMORY = 0x0002
/**
 * Formats that are handles to graphics objects instead of memory. Windows makes them again from
 * the device-independent formats that accompany them.
 */
const isGraphicsHandle = (format: number) =>
  [2, 3, 9, 14].includes(format) || (format >= 0x80 && format <= 0x8e) || (format >= 0x200 && format <= 0x3ff)
/** Formats that only mean something while the program that copied them still owns the clipboard. */
const ownerBoundFormats = ['DataObject', 'Ole Private Data']

// Windows accepts data only from a clipboard owner with a window. This one is never shown.
const MESSAGE_ONLY = -3
let clipboardOwner: unknown
const owner = () =>
  (clipboardOwner ??= CreateWindowExW(0, 'STATIC', null, 0, 0, 0, 0, 0, MESSAGE_ONLY, null, null, null))

/** Another program may be using the clipboard for a moment, so this tries for a while. */
async function withClipboard<T>(work: () => T): Promise<T> {
  for (let attempts = 0; !OpenClipboard(owner()); attempts++) {
    if (attempts === 25) throw new Error('Another program is using the clipboard.')
    await wait(20)
  }
  try {
    return work()
  } finally {
    CloseClipboard()
  }
}

function formatName(format: number): string {
  const name = Buffer.alloc(512)
  return name.toString('utf16le', 0, 2 * GetClipboardFormatNameW(format, name, 256))
}

function readFormat(format: number): Buffer | null {
  const memory = GetClipboardData(format)
  const source = memory && GlobalLock(memory)
  if (!source) return null
  try {
    const data = Buffer.alloc(Number(GlobalSize(memory)))
    RtlMoveMemory(data, source, data.length)
    return data
  } finally {
    GlobalUnlock(memory)
  }
}

/** Counts up each time the clipboard changes, even if it is given the same contents again. */
export const clipboardVersion = (): number => GetClipboardSequenceNumber()

export const readClipboard = (): Promise<ClipboardContents> =>
  withClipboard(() => {
    const contents: ClipboardContents = []
    for (let format = 0; (format = EnumClipboardFormats(format)) !== 0; ) {
      if (isGraphicsHandle(format) || ownerBoundFormats.includes(formatName(format))) continue
      const data = readFormat(format)
      if (data) contents.push({ format, data })
    }
    return contents
  })

export const writeClipboard = (contents: ClipboardContents): Promise<void> =>
  withClipboard(() => {
    EmptyClipboard()
    for (const { format, data } of contents) {
      const memory = GlobalAlloc(MOVEABLE_MEMORY, data.length)
      const destination = memory && GlobalLock(memory)
      if (!destination) continue
      RtlMoveMemory(destination, data, data.length)
      GlobalUnlock(memory)
      // Once accepted, the memory belongs to Windows.
      if (!SetClipboardData(format, memory)) GlobalFree(memory)
    }
  })

/**
 * VS Code and editors made from it copy the whole line when nothing is selected, and say so in
 * the data that web pages may add to a copy.
 */
const copiedWithoutSelection = () =>
  readFormat(RegisterClipboardFormatW('Chromium Web Custom MIME Data Format'))?.includes(
    Buffer.from('"isFromEmptySelection":true', 'utf16le')
  ) ?? false

/** The text of a copied selection, or an empty string if there was no selection or no text. */
export const readCopiedSelection = (): Promise<string> =>
  withClipboard(() => {
    if (copiedWithoutSelection()) return ''
    return readFormat(UNICODE_TEXT)?.toString('utf16le').split('\0')[0] ?? ''
  })

// --- Keyboard ---

const CONTROL = 0x11
const INSERT = 0x2d
const C = 0x43
const modifiers = [0x10, CONTROL, 0x12, 0x5b, 0x5c]
const EXTENDED = 1
const KEY_UP = 2

const isDown = (key: number) => (GetAsyncKeyState(key) & 0x8000) !== 0

/** The keys of a hotkey are still held when it fires, and would change what we send. */
export async function waitForKeysReleased(): Promise<void> {
  for (let waited = 0; waited < 1500 && modifiers.some(isDown); waited += 15) await wait(15)
  for (const key of modifiers.filter(isDown)) keybd_event(key, 0, KEY_UP, 0)
}

/** Ctrl+C in a terminal with nothing selected would stop the running program. */
const terminals = ['ConsoleWindowClass', 'CASCADIA_HOSTING_WINDOW_CLASS']

/** Asks the active program to copy its selection. */
export function sendCopy(): void {
  const className = Buffer.alloc(512)
  const length = GetClassNameW(GetForegroundWindow(), className, 256)
  const inTerminal = terminals.includes(className.toString('utf16le', 0, 2 * length))
  const [key, flags] = inTerminal ? [INSERT, EXTENDED] : [C, 0]
  keybd_event(CONTROL, 0, 0, 0)
  keybd_event(key, 0, flags, 0)
  keybd_event(key, 0, flags | KEY_UP, 0)
  keybd_event(CONTROL, 0, KEY_UP, 0)
}
