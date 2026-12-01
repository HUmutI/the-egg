import { nextTask } from './util'

const API = 'https://app.the-egg.club/api/next-event'

type NextEvent = {
  number: number
  startsAt: string
  url: string
  location?: string | null
  applicationsOpen?: boolean
  /** This Sunday's Luma page, when the app's admin has set one. */
  applyUrl?: string | null
  /** This Sunday's sponsor, when it has one. */
  sponsor?: { name: string; url: string } | null
}

/** Where the next Sunday stands: on today, taking applications, or not yet. */
type State = 'live' | 'open' | 'soon' | 'next'

// The club runs 10:30 to 18:30. The app keeps a Sunday "current" for a day
// (for late submissions), but once the evening's done the page should stop
// saying it's on (half an hour of slack for the last pitch).
const LIVE_FOR = 8.5 * 60 * 60 * 1000

/** Fill a template kept on the element itself (`data-<state>`), so every word stays in index.html. */
function fill(el: HTMLElement | null, key: string, vars: Record<string, string>) {
  const tpl = el?.dataset[key]
  if (!el || tpl == null) return false
  // templates may carry markup; the values come from the app, so escape them
  el.innerHTML = tpl.replace(/\{(\w+)\}/g, (_, k: string) => escape(vars[k] ?? ''))
  return true
}

/** The dates as the club writes them, on Istanbul's clock (made once). */
let made: { short: Intl.DateTimeFormat; long: Intl.DateTimeFormat } | null = null
function formats() {
  if (made) return made
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Europe/Istanbul' })
  made = { short: fmt({ weekday: 'short', day: 'numeric', month: 'short' }), long: fmt({ weekday: 'long', day: 'numeric', month: 'long' }) }
  return made
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * The next Sunday, from the app: the hero's date line and the ticket in the
 * join section. The page ships with a complete, date-free version of both, so
 * if the app is slow or down nothing breaks — it just stays general.
 * (Applying happens on Luma, one page a Sunday. Until the next Sunday's page is up, its
 * applications aren't open yet ('soon'), and the Apply buttons take you to its page on the app instead;
 * after that they go to the Luma page the app gives for it, or stay on the one written in index.html.)
 */
export async function initNextSunday() {
  const heroNext = document.getElementById('heroNext')
  try {
    await fillNextSunday(heroNext)
  } finally {
    // The hero's line waits out of sight until it is known what it says (story.css): with no
    // date to show, it comes in with its general words.
    if (heroNext && !heroNext.dataset.state) heroNext.dataset.state = 'none'
  }
}

async function fillNextSunday(heroNext: HTMLElement | null) {
  let event: NextEvent | null
  // The first date format in a time zone is slow (it loads the zone data): do it while the app answers.
  void nextTask().then(formats)
  try {
    // (not AbortSignal.timeout: before Safari 16 it doesn't exist, and the throw left the date out)
    const slow = new AbortController()
    setTimeout(() => slow.abort(), 4000)
    const res = await fetch(API, { signal: slow.signal })
    if (!res.ok) return
    event = await res.json()
  } catch {
    return
  }
  if (!event?.startsAt) return

  const start = new Date(event.startsAt)
  if (Number.isNaN(start.getTime())) return
  const age = Date.now() - start.getTime()
  // The app falls back to the most recent Sunday when nothing is scheduled;
  // once that Sunday is over, the page stays general.
  if (age >= LIVE_FOR) return

  const state: State =
    age > 0 ? 'live' : event.applicationsOpen === true ? 'open' : event.applicationsOpen === false ? 'soon' : 'next'

  const { short, long } = formats()
  const vars = {
    n: String(event.number).padStart(3, '0'),
    short: short.format(start),
    long: long.format(start),
    place: event.location?.trim() || 'METU, Ankara',
  }

  // hero: the date line over the facts
  if (fill(heroNext, state, vars)) heroNext!.dataset.state = state

  // hero facts: where this Sunday is (it moves), and who's backing it if anyone
  const place = document.getElementById('heroPlace')
  if (place && event.location?.trim()) place.textContent = event.location.trim()
  const sponsor = document.getElementById('heroSponsor')
  const backer = event.sponsor
  if (sponsor && backer?.name && /^https:\/\//i.test(backer.url ?? '')) {
    const a = document.createElement('a')
    a.href = backer.url
    a.target = '_blank'
    a.rel = 'noopener'
    a.textContent = backer.name
    sponsor.replaceChildren('sponsored by ', a)
    sponsor.hidden = false
  }

  // join: the ticket
  const ticket = document.getElementById('ticket')
  if (ticket) {
    ticket.dataset.state = state
    for (const el of ticket.querySelectorAll<HTMLElement>('[data-tpl]')) fill(el, 'tpl', vars)
    const no = document.getElementById('ticketNo')
    if (no) no.hidden = false
    fill(document.getElementById('ticketStatus'), state, vars)
  }

  // apply: the Luma page on the buttons is the last Sunday's until the next one's is up.
  // Once the app has this Sunday's own page (set in its admin), the buttons go there, so a
  // new Sunday needs no change here. Only an https link is taken from the app.
  const apply =
    state === 'soon' ? event.url : event.applyUrl && /^https:\/\//i.test(event.applyUrl) ? event.applyUrl : null
  if (apply) {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href*="luma.com/"]')) a.href = apply
  }

  // the ticket's lines can change its height: let the scroll triggers re-measure
  document.dispatchEvent(new Event('egg:relayout'))
}
