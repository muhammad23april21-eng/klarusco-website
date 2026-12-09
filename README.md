# Accounting & Financial Services Website

Multi-page marketing site built with **React 19 + Vite + TypeScript**, **React Router**, **Framer Motion** and **Lucide** icons. Styling is plain CSS with design tokens (forest green, warm ivory, champagne gold, charcoal, soft sage).

## Commands

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build to dist/
npm run lint
npm run preview   # serve the production build
```

Append `?static` to a dev URL to render all animations in their final state (handy for screenshots).

## Routes

| Path | Page |
| --- | --- |
| `/` | Home: cinematic hero, credibility strip, intro, services index, why us, systems, process, pricing teaser, CTA |
| `/about` | About Us |
| `/services` | Our Services (each service has its own layout) |
| `/systems` | Systems We Work With + Customized Solutions |
| `/how-it-works` | Four-step, scroll-linked timeline |
| `/pricing` | Get a Quote: plan chooser + interactive pricing |
| `/book-a-meeting` | Schedule a Meeting |
| `/contact` | Contact Us + validated form |

The site is a single-page app, so the host must send every path to `index.html`. `public/_redirects` (Netlify) and `vercel.json` (Vercel) already do this; other hosts need an equivalent rewrite.

## Contact form email (Hostinger)

The Contact Us form posts to `public/api/contact.php`, which Vite copies into `dist/` and the deploy workflow uploads to `public_html/api/contact.php`. It sends the full enquiry to **info@klarusco.com** (Reply-To is the visitor) and a short confirmation to the visitor with their name, company and selected plan only. It uses Hostinger SMTP: `smtp.hostinger.com`, port 465, SSL.

**One business email per enquiry.** On submit the visitor's confirmation is sent straight away, while the enquiry waits in `private/pending/` (next to `mail.ini`, created automatically) until the visitor picks an option in the popup. *Contact via Email / WhatsApp*, closing the popup or leaving the page sends the normal enquiry email; *Book a Meeting* sends one combined email (enquiry + meeting) from `api/booking.php`. An enquiry nobody picked up is emailed after 30 minutes, on the next form request. Logic: `public/api/pending.inc.php`.

**The SMTP password is never in the code or in GitHub.** It lives in a private file on the server, outside `public_html`, so the website can't serve it and deploys never overwrite it.

### One-time setup (do this before deploying)

1. In hPanel open **Files → File Manager**, and go to `domains/klarusco.com/` (the folder that *contains* `public_html`).
2. Create a folder named `private` there, so you have `domains/klarusco.com/private/`.
3. Inside it, create a file named `mail.ini`. Paste in the contents of [`server-config/mail.ini.example`](server-config/mail.ini.example) and replace `PUT-THE-MAILBOX-PASSWORD-HERE` with the info@klarusco.com mailbox password. Keep the quotes around the password.
4. Set the permissions for `mail.ini` to **600** (right-click → Permissions).
5. Push to `main`. The workflow builds the site and uploads `api/contact.php`.
6. Submit a test enquiry on https://klarusco.com/contact and check both inboxes.

If the form says it couldn't send, look at **hPanel → Advanced → PHP error logs** for lines starting with `[contact]`. They report a missing config file, a refused login or a connection problem, and they never include the password.

### Built-in protection

- POST + JSON only, accepted only from https://klarusco.com and https://www.klarusco.com (`allowed_origins`)
- Server-side validation of every field; header-injection-safe
- Hidden honeypot field to silently drop bot submissions
- Limit of 5 submissions per IP address per hour (`rate_limit` / `rate_window`)
- The confirmation email never repeats the visitor's free-text message, so the form can't be used to send spam

### Local development

Both `.env.development` and `.env.production` set `VITE_FORM_ENDPOINT=/api/contact.php` and `VITE_BOOKING_ENDPOINT=/api/booking.php`, so localhost and the live site call the same PHP endpoints. During `npm run dev` the Vite dev server forwards `/api/*` to the local PHP server (`npm run dev:api`); without it, or without a local `private/mail.ini`, the form shows its "could not be sent" error instead of the success popup.

**Meeting requests during development:** `.env.development` points the popup's meeting form at `/api/booking.php`, and the Vite dev server forwards `/api/*` to a local PHP server. Run both:

1. Create `private/mail.ini` in the project folder (git-ignored) from [`server-config/mail.ini.example`](server-config/mail.ini.example) with real SMTP details, or set `KLARUS_MAIL_CONFIG` to another `mail.ini`.
2. `npm run dev:api` — PHP server on `127.0.0.1:8099` (needs PHP 8.1+ on your PATH).
3. `npm run dev` — the site; meeting requests now send real emails through that `mail.ini`.

Without the PHP server running, the meeting form shows a "could not be sent" error.

## Editing content

All business copy, pricing, navigation and image paths live in [`src/content/site.ts`](src/content/site.ts), taken from *Webs Site Content.docx*. Pages only render this data.

## Configuration still needed

Copy `.env.example` to `.env.local` and fill in:

| Variable | Used for | When it's empty |
| --- | --- | --- |
| `VITE_WHATSAPP_NUMBER` | WhatsApp links (digits, international format) | The card shows "Contact detail to be added" |
| `VITE_CONTACT_EMAIL` | Email links (mailto) | The card shows "Contact detail to be added" |
| `VITE_BOOKING_URL` | Book a Meeting embed (Calendly, Cal.com, Microsoft Bookings…) | A clearly labelled scheduler placeholder appears |
| `VITE_FORM_ENDPOINT` | Contact form submission (any endpoint that accepts JSON POSTs, e.g. Formspree) | The form validates, then says the message was **not** sent and offers email/WhatsApp instead |

## Images

Photos in `public/images/` are optimized WebP files downloaded from Unsplash (free to use under the Unsplash License). If a file goes missing, the `Img` component shows a branded fallback surface instead of a broken image.

## Brand

The Klarus & Co wordmark and its “Next Is Now” tagline are typographic (no icon). Their text lives in `brand` in `src/content/site.ts`; to use final logo artwork, replace the contents of `src/components/layout/Logo.tsx`. The browser-tab icons (`public/favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`) use a navy “K&C” monogram; when replacing them, bump the `?v=` number on their links in `index.html` so browsers drop cached copies.
