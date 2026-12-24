const namedKeys: Record<string, string> = {
  Space: 'Space', Enter: 'Return', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End',
  PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left',
  ArrowRight: 'Right', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';',
  Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`'
}

function keyName(code: string): string | null {
  const plain = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2}))$/.exec(code)
  if (plain) return plain[1] ?? plain[2] ?? plain[3]!
  const numpad = /^Numpad(\d)$/.exec(code)
  return numpad ? `num${numpad[1]}` : (namedKeys[code] ?? null)
}

export const isModifier = (key: string): boolean =>
  ['Control', 'Alt', 'AltGraph', 'Shift', 'Meta'].includes(key)

/**
 * The combination a key press stands for, in Electron's notation, or null if it is unsuitable.
 * Fewer than two modifiers would take over ordinary shortcuts such as Ctrl+C.
 */
export function acceleratorFor(event: KeyboardEvent): string | null {
  const modifiers = [
    event.ctrlKey && 'Control',
    event.altKey && 'Alt',
    event.shiftKey && 'Shift',
    event.metaKey && 'Super'
  ].filter((name) => name !== false)
  const key = keyName(event.code)
  if (!key || (modifiers.length < 2 && !/^F\d/.test(key))) return null
  return [...modifiers, key].join('+')
}
