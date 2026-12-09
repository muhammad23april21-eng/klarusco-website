import type { MouseEvent } from 'react'
import { routes } from '../content/site'

/** A plain left click or tap (not a new-tab / modifier click). */
function isPlainClick(e: MouseEvent<HTMLAnchorElement>) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
}

const currentPath = () => window.location.pathname.replace(/\/+$/, '') || '/'

/**
 * "Get a Quote" / "Contact Us" click handler. Elsewhere the link navigates to Contact Us as usual; when the
 * visitor is already on Contact Us, the page loads again from the top (a router link to the
 * current page would otherwise do nothing).
 */
export function reloadIfOnContact(e: MouseEvent<HTMLAnchorElement>) {
  if (!isPlainClick(e) || currentPath() !== routes.contact) return
  e.preventDefault()
  // Mobile browsers may restore the old scroll position when the same URL loads again:
  // jump to the top first and turn restoration off, so the fresh page always starts at the top.
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  // A fresh navigation (not reload()) so the browser starts at the top instead of restoring the scroll position.
  window.location.assign(routes.contact)
}

/** Any other link to the page the visitor is already on: scroll back to the top instead of doing nothing. */
export function scrollTopIfSamePage(to: string) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(e) || currentPath() !== (to.replace(/\/+$/, '') || '/')) return
    e.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

/** Click handler for a site link: Contact Us reloads (see above), other pages scroll to the top. */
export function samePageLinkHandler(to: string) {
  return to === routes.contact ? reloadIfOnContact : scrollTopIfSamePage(to)
}
