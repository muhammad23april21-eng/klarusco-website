import type { MouseEvent } from 'react'
import { routes } from '../content/site'

/**
 * "Get a Quote" click handler. Elsewhere the link navigates to Contact Us as usual; when the
 * visitor is already on Contact Us, the page loads again from the top (a router link to the
 * current page would otherwise do nothing).
 */
export function reloadIfOnContact(e: MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return // new tab etc.
  if (window.location.pathname.replace(/\/+$/, '') !== routes.contact) return
  e.preventDefault()
  // A fresh navigation (not reload()) so the browser starts at the top instead of restoring the scroll position.
  window.location.assign(routes.contact)
}
