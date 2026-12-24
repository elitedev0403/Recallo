import { Notification } from 'electron'
import { iconPath } from './main-window'

// Kept until dismissed: a Notification that is garbage collected loses its click.
const showing = new Set<Notification>()

/** Shows a brief Windows notification without taking focus. */
export function notify(title: string, body: string, onClick?: () => void): void {
  const notification = new Notification({ title, body, icon: iconPath, silent: true })
  showing.add(notification)
  notification.on('close', () => showing.delete(notification))
  if (onClick) notification.on('click', onClick)
  notification.show()
}
