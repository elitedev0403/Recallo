import { useEffect, useRef } from 'react'

interface Props {
  question: string
  consequence: string
  action: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ question, consequence, action, onConfirm, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])

  return (
    <dialog ref={dialog} aria-label={question} onClose={onCancel}>
      <h2>{question}</h2>
      <p>{consequence}</p>
      <div className="actions">
        <button autoFocus onClick={onCancel}>
          Cancel
        </button>
        <button className="danger" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </dialog>
  )
}
