import { useEffect, useRef, useState } from 'react'
import type { HotkeyAction, HotkeyChange } from '../../bridge'
import { hotkeyLabel } from '../../hotkey-label'
import { acceleratorFor, isModifier } from './accelerator'
import { useCoreAccess, useCoreQuery } from './core-access'
import { ModelSetting } from './ModelSetting'

const actionNames: Record<HotkeyAction, string> = {
  saveText: 'Save the selected writing as a Text',
  addWord: 'Add a Word'
}

export function Settings() {
  const { attempt } = useCoreAccess()
  const [choosing, setChoosing] = useState<HotkeyAction | null>(null)
  const [message, setMessage] = useState('')
  const state = useCoreQuery(() => window.recallo.getHotkeyState(), [])

  const report = (change: HotkeyChange) => {
    if (change.outcome === 'changed') setMessage('')
    else if (change.outcome === 'used-by-recallo') {
      setMessage('Not changed. The other Recallo hotkey already uses that combination.')
    } else {
      setMessage(
        `Not changed. ${hotkeyLabel(change.accelerator)} is used by another program or by Windows.`
      )
    }
  }

  const choose = (accelerator: string) => {
    if (!choosing) return
    setChoosing(null)
    void attempt(async () => report(await window.recallo.changeHotkey(choosing, accelerator)))
  }

  if (!state) return null

  return (
    <section className="settings">
      <h1>Settings</h1>
      <h2>Hotkeys</h2>
      <ul>
        {(['saveText', 'addWord'] as const).map((action) => (
          <li key={action}>
            <span className="action-name">
              {actionNames[action]}
              {state.unavailable.includes(action) && choosing === null && (
                <span className="failure">Not working: another program uses this combination.</span>
              )}
            </span>
            {choosing === action ? (
              <HotkeyChooser
                onChoose={choose}
                onStop={(reason) => {
                  setChoosing(null)
                  setMessage(reason)
                }}
              />
            ) : (
              <kbd>{hotkeyLabel(state.hotkeys[action])}</kbd>
            )}
            <button
              disabled={choosing !== null}
              aria-label={`Change: ${actionNames[action]}`}
              onClick={() => {
                setMessage('')
                setChoosing(action)
              }}
            >
              Change
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{message}</p>
      <button
        disabled={choosing !== null}
        onClick={() => void attempt(async () => report(await window.recallo.resetHotkeys()))}
      >
        Reset both hotkeys
      </button>
      <ModelSetting />
      <h2>Backups</h2>
      <p>Recallo backs up your Texts and Words once a day and keeps the latest 14 backups.</p>
      <button onClick={() => void attempt(() => window.recallo.openBackupFolder())}>
        Open backup folder
      </button>
    </section>
  )
}

const countModifiers = (event: KeyboardEvent) =>
  [event.ctrlKey, event.altKey, event.shiftKey, event.metaKey].filter(Boolean).length

interface ChooserProps {
  onChoose: (accelerator: string) => void
  onStop: (reason: string) => void
}

/** Waits for the user to press a new combination. */
function HotkeyChooser({ onChoose, onStop }: ChooserProps) {
  const [hint, setHint] = useState('Press the new keys, or Esc to cancel')
  const modifiersHeld = useRef(0)

  useEffect(() => {
    void window.recallo.pauseHotkeys()
    return () => void window.recallo.resumeHotkeys()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      if (isModifier(event.key)) {
        modifiersHeld.current = Math.max(modifiersHeld.current, countModifiers(event))
        return
      }
      modifiersHeld.current = 0
      if (event.key === 'Escape' && countModifiers(event) === 0) return onStop('')
      const accelerator = acceleratorFor(event)
      if (accelerator) onChoose(accelerator)
      else setHint('Use two of Ctrl, Alt, Shift and Win with another key, or a function key')
    }
    const onKeyUp = (event: KeyboardEvent) => {
      event.preventDefault()
      if (countModifiers(event) > 0) return
      // Windows hides the rest of a combination that is another program's hotkey.
      if (modifiersHeld.current >= 2) {
        setHint(
          'No other key arrived. If you pressed one, another program uses that combination. ' +
            'Press different keys, or Esc to keep the old ones.'
        )
      }
      modifiersHeld.current = 0
    }
    const onBlur = () =>
      onStop(
        modifiersHeld.current ? 'Not changed. Another program responded to that combination.' : ''
      )

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  })

  return <span className="hint">{hint}</span>
}
