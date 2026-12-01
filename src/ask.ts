/**
 * "Ask the egg", bottom right: the app's agent in a pop-up. The pop-up is a frame of
 * app.the-egg.club/ask/embed, so it's the same bot as in the app (same answers, same
 * budget and limits), and nothing about it lives here but the button and the box.
 * The frame only loads on the first open: nobody pays for it who doesn't ask.
 */
const EMBED = 'https://app.the-egg.club/ask/embed'

export function initAsk() {
  const wrap = document.createElement('div')
  wrap.className = 'ask'
  wrap.innerHTML = `
    <div class="ask__panel" id="askPanel" role="dialog" aria-label="Ask the egg" hidden>
      <div class="ask__head">
        <p class="ask__title">ask the egg <span aria-hidden="true">🥚</span></p>
        <button class="ask__close" type="button" aria-label="Close">✕</button>
      </div>
    </div>
    <button class="btn btn--ink ask__fab" type="button" aria-expanded="false" aria-controls="askPanel">
      <span><span aria-hidden="true">🥚</span> Ask the egg</span>
    </button>`
  document.body.append(wrap)

  const panel = wrap.querySelector<HTMLElement>('.ask__panel')!
  const fab = wrap.querySelector<HTMLButtonElement>('.ask__fab')!
  const label = fab.querySelector('span')!

  const set = (open: boolean) => {
    if (open && !panel.querySelector('iframe')) {
      const frame = document.createElement('iframe')
      frame.src = EMBED
      frame.title = 'Ask the egg'
      frame.className = 'ask__frame'
      frame.loading = 'eager'
      panel.append(frame)
    }
    panel.hidden = !open
    wrap.classList.toggle('is-open', open)
    fab.setAttribute('aria-expanded', String(open))
    label.innerHTML = open ? 'Close' : '<span aria-hidden="true">🥚</span> Ask the egg'
  }

  fab.addEventListener('click', () => set(panel.hidden))
  wrap.querySelector('.ask__close')!.addEventListener('click', () => {
    set(false)
    fab.focus()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) set(false)
  })
}
