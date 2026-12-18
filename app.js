// Polyfills only where the native feature is missing
if (!('commandForElement' in HTMLButtonElement.prototype)) await import('https://esm.sh/invokers-polyfill')
if (!Object.hasOwn(HTMLElement.prototype, 'focusGroup')) {
  const { polyfill } = await import('https://esm.sh/@microsoft/focusgroup-polyfill')
  polyfill?.()
}

const $ = s => document.querySelector(s)

const api = async (url, data) => {
  const res = await fetch(url, data && { method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(60_000) })
  return res.json()
}

// ---- i18n: lang/{code}.json; the language from settings, else the first browser language we have (en-US, then en), else en
const boot = await api('/state').catch(() => null)
const langs = boot?.langs ?? ['en']
const lang = [boot?.cfg.lang, ...navigator.languages.flatMap(l => [l, l.split('-')[0]])].find(l => langs.includes(l)) ?? 'en'
const dict = await fetch(`/lang/${lang}.json`).then(r => r.json()).catch(() => ({}))
// each language named in itself (English, Русский), so it's findable whatever the current language
$('#lang').append(...langs.map(l => new Option(new Intl.DisplayNames([l], { type: 'language' }).of(l).replace(/^./, c => c.toLocaleUpperCase(l)), l)))
const plural = new Intl.PluralRules(lang)
// t('key', { n: 3 }): {var} substitution; an object value is a plural form set picked by n
function t(key, vars = {}) {
  let s = dict[key] ?? key
  if (typeof s === 'object') s = s[plural.select(vars.n)] ?? s.other
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
}
document.documentElement.lang = lang
for (const root of [document, ...[...document.querySelectorAll('template')].map(tpl => tpl.content)]) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n)
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder)
  for (const el of root.querySelectorAll('[data-i18n-aria-label]')) el.ariaLabel = t(el.dataset.i18nAriaLabel)
}

// ---- toasts: popover=manual (no light dismiss, several can stack), announced via ariaNotify or the live region
function toast(text, { error = false, ms = 6000 } = {}) {
  const el = Object.assign(document.createElement('div'), { className: `toast${error ? ' err' : ''}` })
  el.setAttribute('popover', 'manual')
  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕', ariaLabel: t('toast.close') })
  close.popoverTargetElement = el
  close.popoverTargetAction = 'hide'
  el.append(Object.assign(document.createElement('span'), { textContent: text }), close)
  $('#toasts').append(el)
  el.showPopover()
  if (document.ariaNotify) document.ariaNotify(text)
  else $('#announce').textContent = text
  el.addEventListener('toggle', e => {
    if (e.newState !== 'closed') return
    if (el.contains(document.activeElement)) $('#list').focus()
    setTimeout(() => el.remove(), 300)
  })
  const later = () => setTimeout(() => el.matches(':focus-within') ? later() : el.hidePopover(), ms)
  if (!error) later() // errors stay until closed
}

// ---- tabs (focusgroup gives arrow keys + roles; selection follows focus)
const tabs = [...document.querySelectorAll('.tablist button')]
const panelOf = tab => document.getElementById(tab.id.replace('tab-', 'panel-'))
function select(tab) {
  for (const t of tabs) {
    const on = t === tab
    t.ariaSelected = String(on)
    t.toggleAttribute('focusgroupstart', on)
    if (on) panelOf(t).removeAttribute('hidden')
    else panelOf(t).hidden = 'until-found'
  }
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' })
}
for (const t of tabs) {
  t.addEventListener('click', () => select(t))
  t.addEventListener('focus', () => select(t))
  panelOf(t).addEventListener('beforematch', () => select(t)) // find-in-page revealed a hidden panel
}

// ---- tables: built from <template>s with textContent only, so track names can't inject HTML
const tables = Object.fromEntries(['queue', 'done'].map(name => {
  const wrap = $('#table-tpl').content.firstElementChild.cloneNode(true)
  const cap = wrap.querySelector('caption')
  cap.id = `cap-${name}`
  wrap.setAttribute('aria-labelledby', cap.id)
  document.getElementById(`panel-${name}`).append(wrap)
  return [name, { cap, body: wrap.querySelector('tbody') }]
}))

function row(track) {
  const tr = $('#row-tpl').content.firstElementChild.cloneNode(true)
  tr.querySelector('th').textContent = track.q
  const st = tr.querySelector('.state')
  st.dataset.s = track.state
  st.textContent = t(`state.${track.state}`)
  const pr = tr.querySelector('progress')
  pr.ariaLabel = t('table.progressOf', { q: track.q })
  if (track.state === 'downloading') pr.value = track.progress ?? 0
  else if (track.state === 'done') pr.value = 1
  else if (['searching', 'queued', 'peer queue'].includes(track.state)) pr.removeAttribute('value') // indeterminate
  else pr.hidden = true
  tr.querySelector('.info').textContent = track.info ?? ''
  const del = tr.querySelector('.del')
  del.value = track.id
  del.ariaLabel = t('table.delete', { q: track.q })
  return tr
}

let last = '', filled = false
async function tick() {
  const s = await api('/state').catch(() => null)
  if (!s) return void ($('#st').textContent = t('status.noServer'))
  $('#st').textContent = s.status
  if (!filled) {
    filled = true
    const { elements: el } = $('#cfg')
    for (const [k, v] of Object.entries(s.cfg)) {
      if (!el[k] || k === 'pass') continue
      if (el[k].type === 'checkbox') el[k].checked = v
      else el[k].value = v ?? ''
    }
    el.pass.required = !s.cfg.hasPass
    $('#pass-hint').textContent = s.cfg.hasPass ? t('settings.passSaved') : ''
    if (!s.cfg.user) $('#settings').showModal()
  }
  const json = JSON.stringify(s.tracks)
  if (json === last) return // nothing changed: keep the DOM (and focus) untouched
  last = json
  const { done = [], queue = [] } = Object.groupBy(s.tracks, t => t.state === 'done' ? 'done' : 'queue')
  for (const [name, list] of Object.entries({ queue, done })) {
    const { body, cap } = tables[name]
    const focused = body.contains(document.activeElement) ? document.activeElement.value : null
    body.replaceChildren(...list.map(row))
    cap.textContent = list.length ? t('table.count', { n: list.length }) : t(`table.empty.${name}`)
    if (focused) body.querySelector(`.del[value="${focused}"]`)?.focus()
  }
  $('#tab-queue').textContent = t('tabs.queue', { n: queue.length })
  $('#tab-done').textContent = t('tabs.done', { n: done.length })
}

// ---- custom invoker commands; the command event doesn't bubble, so listen on the commandfor target
$('#tracks').addEventListener('command', async ({ command, source }) => {
  if (command === '--delete') {
    const name = source.closest('tr').querySelector('th').textContent
    const next = source.closest('tr').nextElementSibling?.querySelector('.del') ?? $('#list')
    await api('/delete', { id: Number(source.value) })
    next.focus() // the row (and its focused button) is about to disappear
    toast(t('toast.deleted', { name }))
  } else if (command === '--retry') {
    await api('/retry', {})
    toast(t('toast.retried'))
  }
  tick()
})

// ---- forms
$('#cfg').addEventListener('submit', async e => {
  e.preventDefault()
  const f = e.currentTarget
  const r = await api('/config', { ...Object.fromEntries(new FormData(f)), preferFlac: f.elements.preferFlac.checked })
  if ((f.elements.lang.value || undefined) !== (boot?.cfg.lang || undefined)) return location.reload() // re-render everything in the new language
  f.elements.pass.value = ''
  $('#settings').close()
  filled = false
  toast(t(r.relogin ? 'toast.savedRelogin' : 'toast.saved'))
  tick()
})

$('#add').addEventListener('submit', async e => {
  e.preventDefault()
  const f = e.currentTarget, btn = $('#add-btn')
  if (btn.ariaDisabled === 'true') return
  btn.ariaDisabled = 'true'
  btn.textContent = t('add.adding')
  try {
    const r = await api('/tracks', { list: f.elements.list.value })
    if (r.error) return toast(r.error, { error: true })
    f.reset()
    toast(t('toast.added', { n: r.added }) + (r.skipped ? t('toast.skipped', { n: r.skipped }) : ''))
  } catch (err) {
    toast(t('toast.failed', { msg: err.message }), { error: true })
  } finally {
    btn.ariaDisabled = 'false'
    btn.textContent = t('add.submit')
    tick()
  }
})

tick()
setInterval(tick, 1500)
