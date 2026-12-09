import { Link } from 'react-router-dom'
import { ArrowUp, Mail } from 'lucide-react'
import { brand, hero, nav, popupContact, routes, services } from '../../content/site'
import { Logo } from './Logo'
import { reloadIfOnContact, samePageLinkHandler } from '../../hooks/reloadContact'

/** Official WhatsApp brand glyph. */
function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

/** WhatsApp +92 322 8504060 — opens a chat with this number. */
const footerWhatsApp = { href: `https://wa.me/${popupContact.whatsappNumber}`, label: '+92 322 8504060' }
/** Opens the visitor's default email application. */
const footerEmail = { href: `mailto:${popupContact.email}`, label: popupContact.email }

export function Footer() {

  return (
    <footer className="footer">
      <div className="footer__lines" aria-hidden="true" />
      <div className="container">
        <div className="footer__main">
          <div className="footer__brand">
            <Logo tone="light" />
            <p className="footer__statement">
              {hero.tagline.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </p>
            <div className="footer__cta">
              <Link to={routes.contact} className="btn btn--gold" onClick={reloadIfOnContact}>
                <span>Get a Quote</span>
              </Link>
            </div>
            <div className="footer__experience">
              <span className="footer__figure">
                20<sup>+</sup>
              </span>
              <span>Years of professional experience</span>
            </div>
          </div>

          <nav className="footer__col" aria-label="Company">
            <h2 className="footer__heading">Company</h2>
            <ul className="footer__links">
              {nav.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} onClick={samePageLinkHandler(n.to)}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="footer__col" aria-label="Services">
            <h2 className="footer__heading">Services</h2>
            <ul className="footer__links">
              {services.items.map((s) => (
                <li key={s.slug}>
                  <Link to={`${routes.services}#${s.slug}`}>{s.title}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="footer__col">
            <h2 className="footer__heading">Get in touch</h2>
            <ul className="footer__links footer__contact">
              <li>
                <WhatsAppIcon size={16} />
                <a href={footerWhatsApp.href} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${footerWhatsApp.label}`}>
                  {footerWhatsApp.label}
                </a>
              </li>
              <li>
                <Mail size={16} aria-hidden="true" />
                <a href={footerEmail.href} aria-label={`Email ${footerEmail.label}`}>
                  {footerEmail.label}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <p>
            © {new Date().getFullYear()} {brand.name}. All rights reserved.
          </p>
          <button type="button" className="footer__totop" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            Back to top <ArrowUp size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  )
}
