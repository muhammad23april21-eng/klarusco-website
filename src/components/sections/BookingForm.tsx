import { useId, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowLeft, Info, Loader2 } from 'lucide-react'
import { config } from '../../content/site'
import { countries, findCountry } from '../../content/countries'

/*
 * Meeting request form inside the contact-options popup ("Book a Meeting"): sends the request to
 * the team and a confirmation to the visitor. The date and time are preferences only — the team
 * confirms availability manually.
 * Window: today + 7 days, every day of the week, one-hour slots around the clock (24 hours)
 * in Pakistan time (PKT, UTC+5). public/api/booking.php re-checks all of this.
 */

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000 // Pakistan has no daylight saving
const WINDOW_DAYS = 7
/** "12–1 AM", "9–10 AM", "11 AM–12 PM", … "11 PM–12 AM" */
const formatSlot = (hour: number) => {
  const h12 = (h: number) => h % 12 || 12
  const ap = (h: number) => (h % 24 < 12 ? 'AM' : 'PM')
  const end = hour + 1
  return ap(hour) === ap(end)
    ? `${h12(hour)}–${h12(end)} ${ap(end)}`
    : `${h12(hour)} ${ap(hour)}–${h12(end)} ${ap(end)}`
}
const SLOTS = Array.from({ length: 24 }, (_, hour) => ({ hour, label: formatSlot(hour) }))

interface WindowDay {
  date: string // YYYY-MM-DD (PKT)
  weekdayShort: string
  dayMonth: string
  longText: string // "Tuesday, 17 November 2026"
  /** Start hours that have already begun (today only) */
  pastHours: number[]
}

/** Today + the next 7 days in Pakistan time, computed from the visitor's clock. */
function bookingWindow(): WindowDay[] {
  const t = new Date(Date.now() + PKT_OFFSET_MS) // read with UTC getters = Pakistan wall-clock time
  const days: WindowDay[] = []
  for (let i = 0; i <= WINDOW_DAYS; i++) {
    const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + i))
    const fmt = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
    days.push({
      date: d.toISOString().slice(0, 10),
      weekdayShort: fmt({ weekday: 'short' }),
      dayMonth: fmt({ day: 'numeric', month: 'short' }),
      longText: fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      pastHours: i === 0 ? SLOTS.filter((s) => s.hour <= t.getUTCHours()).map((s) => s.hour) : [],
    })
  }
  return days
}

export interface BookingPrefill {
  name: string
  email: string
  phone: string
  company: string
  /** ISO country code, as used by the contact form */
  countryCode: string
}

export interface DetailsResult {
  dayText: string
  time: string
}

interface Props {
  prefill?: BookingPrefill
  /** Contact-form payload submitted just before; included in the team's email. */
  enquiry?: object
  /** Id of the enquiry the backend is holding: the team then gets one combined email. */
  enquiryId?: string
  onBack: () => void
  onDone: (result: DetailsResult) => void
}

type FieldKey = 'name' | 'email' | 'phone' | 'company' | 'country' | 'date' | 'time' | 'purpose'
type Errors = Partial<Record<FieldKey, string>>

const visitorTimezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
})()

export function BookingForm({ prefill, enquiry, enquiryId, onBack, onDone }: Props) {
  const uid = useId()
  const [days, setDays] = useState(bookingWindow)
  const [values, setValues] = useState({
    name: prefill?.name ?? '',
    email: prefill?.email ?? '',
    phone: prefill?.phone ?? '',
    company: prefill?.company ?? '',
    country: prefill?.countryCode ?? '',
    date: '',
    hour: null as number | null,
    purpose: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  // Blocks a second click before React re-renders (prevents duplicate meeting emails)
  const sendingRef = useRef(false)
  const [formError, setFormError] = useState('')

  const selectedDay = days.find((d) => d.date === values.date)
  const slotLabel = SLOTS.find((s) => s.hour === values.hour)?.label

  const validate = (v: typeof values): Errors => {
    const e: Errors = {}
    if (v.name.trim().length < 2) e.name = 'Please enter your full name.'
    if (!v.email.trim()) e.email = 'Please enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Please enter a valid email address.'
    if (!/^\+?[0-9 ()-]{6,40}$/.test(v.phone.trim()) || v.phone.replace(/\D/g, '').length < 6)
      e.phone = 'Please enter a valid WhatsApp or phone number.'
    if (v.company.trim().length < 2) e.company = 'Please enter your company name.'
    if (!v.country) e.country = 'Please select your country.'
    if (!v.date) e.date = 'Please choose a preferred date.'
    if (v.hour === null) e.time = 'Please choose a preferred time.'
    // Meeting purpose is optional
    return e
  }

  const update = (patch: Partial<typeof values>) => {
    const next = { ...values, ...patch }
    setValues(next)
    if (submitted) setErrors(validate(next))
    setFormError('')
  }

  const countryName = findCountry(values.country)?.name ?? values.country

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (sending || sendingRef.current) return
    setSubmitted(true)
    // The window moves on every day / hour: recompute before checking the choice.
    const fresh = bookingWindow()
    setDays(fresh)
    const freshDay = fresh.find((d) => d.date === values.date)
    let v = values
    if (values.date && (!freshDay || (values.hour !== null && freshDay.pastHours.includes(values.hour)))) {
      v = { ...values, date: freshDay ? values.date : '', hour: null }
      setValues(v)
    }
    const errs = validate(v)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0]
      document.getElementById(`${uid}-${first}`)?.focus()
      return
    }
    const day = fresh.find((d) => d.date === v.date)!
    const slot = SLOTS.find((s) => s.hour === v.hour)!.label

    if (!config.bookingEndpoint) {
      setFormError('Online meeting requests are not available right now. Please contact us by email or WhatsApp instead.')
      return
    }

    const trap = (e.currentTarget as HTMLFormElement).elements.namedItem('website')
    sendingRef.current = true
    setSending(true)
    setFormError('')
    try {
      const res = await fetch(config.bookingEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          kind: 'meeting',
          name: v.name.trim(),
          email: v.email.trim(),
          phone: v.phone.trim(),
          company: v.company.trim(),
          country: countryName,
          date: v.date,
          hour: v.hour,
          purpose: v.purpose.trim(),
          timezone: visitorTimezone,
          enquiry: enquiry ?? null,
          enquiryId: enquiryId ?? null,
          website: trap instanceof HTMLInputElement ? trap.value : '',
        }),
      })
      const body = (await res.json().catch(() => null)) as { ok?: boolean; fields?: string[] } | null
      if (res.ok && body?.ok === true) {
        onDone({ dayText: day.longText, time: `${slot} PKT` })
        return
      }
      if (res.status === 422 && (body?.fields?.includes('date') || body?.fields?.includes('time'))) {
        setDays(bookingWindow())
        setValues((x) => ({ ...x, hour: null }))
        setFormError('That date or time is no longer available. Please choose another preferred time.')
      } else if (res.status === 422) {
        setFormError('Some details could not be accepted. Please check the form and try again.')
      } else if (res.status === 429) {
        setFormError('Too many requests. Please wait a while and try again, or contact us by email or WhatsApp.')
      } else {
        setFormError('Sorry, your meeting request could not be sent. Please try again, or contact us by email or WhatsApp.')
      }
    } catch {
      setFormError('Sorry, your meeting request could not be sent. Please check your connection and try again.')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  const field = (k: FieldKey) => ({
    id: `${uid}-${k}`,
    'aria-invalid': Boolean(errors[k]),
    'aria-describedby': errors[k] ? `${uid}-${k}-err` : undefined,
  })
  const err = (k: FieldKey) =>
    errors[k] ? (
      <span id={`${uid}-${k}-err`} className="field__error">
        <AlertCircle size={13} aria-hidden="true" /> {errors[k]}
      </span>
    ) : null
  const label = (k: FieldKey, text: string) => (
    <label htmlFor={`${uid}-${k}`}>
      {text} <span aria-hidden="true">*</span>
    </label>
  )

  return (
    <form className="cbook" onSubmit={onSubmit} noValidate aria-busy={sending}>
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <fieldset className="cbook__fields" disabled={sending}>
        <div className="cbook__row">
          <div className="field">
            {label('name', 'Full Name')}
            <input {...field('name')} type="text" autoComplete="name" value={values.name} onChange={(e) => update({ name: e.target.value })} />
            {err('name')}
          </div>
          <div className="field">
            {label('email', 'Email')}
            <input {...field('email')} type="email" autoComplete="email" value={values.email} onChange={(e) => update({ email: e.target.value })} />
            {err('email')}
          </div>
        </div>
        <div className="cbook__row">
          <div className="field">
            {label('phone', 'WhatsApp / Phone Number')}
            <input {...field('phone')} type="tel" autoComplete="tel" placeholder="+92 300 1234567" value={values.phone} onChange={(e) => update({ phone: e.target.value })} />
            {err('phone')}
          </div>
          <div className="field">
            {label('company', 'Company Name')}
            <input {...field('company')} type="text" autoComplete="organization" value={values.company} onChange={(e) => update({ company: e.target.value })} />
            {err('company')}
          </div>
        </div>
        <div className="field">
          {label('country', 'Country')}
          <select {...field('country')} value={values.country} onChange={(e) => update({ country: e.target.value })}>
            <option value="" disabled>
              Select country
            </option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          {err('country')}
        </div>

        <div className="field">
          <span className="cbook__label" id={`${uid}-date-label`}>
            Preferred Meeting Date <span aria-hidden="true">*</span>
          </span>
          <div className={`cbook__days${errors.date ? ' is-invalid' : ''}`} role="group" aria-labelledby={`${uid}-date-label`}>
            {days.map((d, i) => {
              // Only today can run out of slots (every hour already started); no day is closed.
              const disabled = d.pastHours.length === SLOTS.length
              const note = disabled ? 'Passed' : 'Available'
              return (
                <button
                  key={d.date}
                  id={i === 0 ? `${uid}-date` : undefined}
                  type="button"
                  className="cbook__day"
                  data-date={d.date}
                  disabled={disabled}
                  aria-pressed={values.date === d.date}
                  aria-label={`${d.longText}: ${note}`}
                  onClick={() => update({ date: d.date, hour: null })}
                >
                  <span className="cbook__dname">{d.weekdayShort}</span>
                  <span className="cbook__dnum">{d.dayMonth}</span>
                  <small>{note}</small>
                </button>
              )
            })}
          </div>
          {err('date')}
        </div>

        <div className="field">
          <span className="cbook__label" id={`${uid}-time-label`}>
            Preferred Meeting Time (Pakistan Standard Time, PKT) <span aria-hidden="true">*</span>
          </span>
          {!selectedDay ? (
            <p className="cbook__hint">Choose a date to see the one-hour time slots.</p>
          ) : (
            <div className="cbook__slots" role="group" aria-labelledby={`${uid}-time-label`}>
              {SLOTS.map((s, i) => {
                const past = selectedDay.pastHours.includes(s.hour)
                return (
                  <button
                    key={s.hour}
                    id={i === 0 ? `${uid}-time` : undefined}
                    type="button"
                    className={`cbook__slot${past ? ' is-past' : ''}`}
                    data-hour={s.hour}
                    disabled={past}
                    aria-pressed={values.hour === s.hour}
                    onClick={() => update({ hour: s.hour })}
                  >
                    <span>{s.label}</span>
                    {past && <small>Passed</small>}
                  </button>
                )
              })}
            </div>
          )}
          {err('time')}
          <p className="cbook__tz">
            Times are Pakistan Standard Time (PKT, UTC+5), any day and any hour, within the next 7 days.
            {visitorTimezone && visitorTimezone !== 'Asia/Karachi' ? ` Your timezone: ${visitorTimezone}.` : ''}
          </p>
        </div>

        <div className="field">
          <label htmlFor={`${uid}-purpose`}>Meeting Purpose</label>
          <textarea {...field('purpose')} rows={3} maxLength={1000} value={values.purpose} onChange={(e) => update({ purpose: e.target.value })} />
          {err('purpose')}
        </div>
      </fieldset>

      {selectedDay && slotLabel && (
        <p className="cbook__summary">
          <Info size={15} aria-hidden="true" />
          <span>
            Preferred: <strong>{selectedDay.longText}</strong>, <strong>{slotLabel} PKT</strong>. This is a request
            &mdash; our team will confirm availability with you.
          </span>
        </p>
      )}

      {formError && (
        <div className="form-msg form-msg--error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <p>{formError}</p>
        </div>
      )}

      <div className="cbook__actions">
        <button type="button" className="cbook__back" onClick={onBack} disabled={sending}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        <button type="submit" className="btn btn--forest" disabled={sending}>
          {sending && <Loader2 className="spin" size={17} aria-hidden="true" />}
          <span>{sending ? 'Sending…' : 'Send Meeting Request'}</span>
        </button>
      </div>
    </form>
  )
}
