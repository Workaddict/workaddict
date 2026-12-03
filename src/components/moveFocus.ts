import type { KeyboardEvent } from 'react'

/** Arrow keys, Home and End move between the items of a menu or listbox. */
export function moveFocus(e: KeyboardEvent<HTMLElement>) {
  const items = [
    ...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"], [role="option"]'),
  ]
  const i = items.indexOf(document.activeElement as HTMLElement)
  const next = {
    ArrowDown: (i + 1) % items.length,
    ArrowUp: (i - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1,
  }[e.key]
  if (next === undefined) return
  e.preventDefault()
  items[next]?.focus()
}
