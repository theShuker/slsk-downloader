const http = require('http')
const fs = require('fs')
const path = require('path')
const { SlskClient, fsShareProvider, FileAttribute, LoginRefusedError } = require('slsk-client')
const { DatabaseSync } = require('node:sqlite')
const { matches, clean } = require('./match')
const { playlistTracks } = require('./playlist')

const db = new DatabaseSync(path.join(__dirname, 'tracks.db'))
db.exec(`CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY, q TEXT UNIQUE NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
  info TEXT DEFAULT '', file TEXT, added_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
try { db.exec('ALTER TABLE tracks ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0') } catch {} // older db
// whatever was in flight (and scheduled retries) when the server died goes back to the queue
db.exec(`UPDATE tracks SET state = 'pending' WHERE state NOT IN ('done', 'failed', 'not found', 'error')`)
const upd = db.prepare(`UPDATE tracks SET state = ?, info = ?, file = ?, attempts = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
const save = t => upd.run(t.state, t.info, t.file ?? null, t.attempts, t.id)

const CFG = path.join(__dirname, 'config.json')
const PORT = process.env.PORT || 3000
const PARALLEL = 3 // ponytail: fixed worker count, make it a setting if needed
const AUDIO = /\.(mp3|flac|m4a|ogg|opus|wav|aiff?)$/i
const MAX_PLACE = 20          // peer queue deeper than this = try someone else
const MAX_QUEUE_WAIT = 180000 // ms waiting in a peer queue before trying someone else
const ATTEMPTS = 3              // the last one is patient: sits in any peer queue, outside the PARALLEL limit
const RETRY_DELAY = 10 * 60000  // between attempts

let cfg = fs.existsSync(CFG) ? JSON.parse(fs.readFileSync(CFG)) : {
  user: '', pass: '', downloadDir: path.join(__dirname, 'downloads'), shareDir: '', preferFlac: false,
}
let client = null
let status = 'offline'
const tracks = db.prepare('SELECT * FROM tracks ORDER BY id').all().map(t => ({ ...t, progress: t.state === 'done' ? 1 : 0 }))
let running = 0

// share only audio files: library dbs (Music.app, rekordbox, djay), plists etc. stay private.
// Uploads are served from this listing only, so anything filtered out cannot be requested either.
const audioOnly = p => ({ ...p, list: async function* () { for await (const e of p.list()) if (AUDIO.test(e.path)) yield e } })

let gen = 0
async function connect(attempt = 0) {
  const my = ++gen // a newer connect() (settings saved again) wins over pending retries
  console.log(new Date().toISOString(), 'connect, attempt', attempt + 1)
  client?.destroy()
  status = attempt ? `connecting (attempt ${attempt + 1})` : 'connecting'
  const shares = cfg.shareDir ? [audioOnly(fsShareProvider({ folders: [cfg.shareDir], root: 'music', followSymlinks: false }))] : []
  client = new SlskClient({ shares, uploads: shares.length ? { slots: 2, queueLimit: 50 } : false, timeout: 30000 })
  client.on('server-disconnect', () => { status = 'reconnecting' })
  client.on('server-reconnect', () => { status = 'online as ' + cfg.user })
  // someone else logged in with this name: reconnecting would just kick each other forever
  client.on('relogged', () => { gen++; client.destroy(); status = 'kicked: this login is used elsewhere — save settings to reconnect' })
  try {
    await client.login(cfg.user, cfg.pass)
    status = 'online as ' + cfg.user
    pump()
  } catch (e) {
    if (my !== gen) return
    if (e instanceof LoginRefusedError) { status = 'login refused: ' + e.message; return } // wrong password: don't hammer
    const wait = Math.min(10 * 2 ** attempt, 120) // 10s, 20s, 40s … 2 min
    status = `login failed: ${e.message}, retrying in ${wait}s`
    console.log(new Date().toISOString(), status)
    setTimeout(() => my === gen && connect(attempt + 1), wait * 1000)
  }
}

function score(r) {
  const flac = /\.flac$/i.test(r.file)
  return (r.slots ? 1e6 : 0) + (cfg.preferFlac && flac ? 5e5 : 0) +
    (flac ? 1411 : r.attribs[FileAttribute.Bitrate] || 0) * 100 + Math.min(r.speed || 0, 1e7) / 1e5 - Math.min(r.queueLength || 0, 999) * 1000
}

async function fetchTrack(t, patient) {
  const c = client
  const requeue = () => { t.state = 'pending'; t.info = 'reconnected, back in queue'; save(t) }
  t.state = 'searching'; t.info = patient ? 'last try, will wait in any queue' : ''; save(t)
  const results = (await client.search({ req: clean(t.q), timeout: 6000 }))
    .filter(r => AUDIO.test(r.file) && r.size > 500e3 && matches(t.q, r.file))
    .sort((a, b) => score(b) - score(a))
  if (t.deleted) return
  if (c !== client) return requeue()
  if (!results.length) return giveUpOn(t, 'not found', 'nothing matching online')
  fs.mkdirSync(cfg.downloadDir, { recursive: true })
  let why = ''
  for (const r of results.slice(0, 10)) {
    if (t.deleted || c !== client) break
    const name = r.file.split(/[\\/]/).pop()
    t.info = `${r.user}: ${name}`
    t.state = 'queued'; save(t)
    let aborted = ''
    try {
      const file = path.join(cfg.downloadDir, name)
      const ac = t.ac = new AbortController()
      const giveUp = patient ? null : setTimeout(() => { aborted = 'waited too long in queues'; ac.abort() }, MAX_QUEUE_WAIT) // cleared once bytes flow
      const d = client.download({ ...r, path: file, timeout: patient ? undefined : 90000, signal: ac.signal })
      d.on('progress', p => {
        if (p.receivedBytes > 0) clearTimeout(giveUp)
        if (t.state !== 'downloading') { t.state = 'downloading'; save(t) }
        t.progress = p.progress
      })
      d.on('queue', place => {
        if (!patient && place > MAX_PLACE) { aborted = `peer queues too long (#${place})`; return ac.abort() }
        t.state = 'peer queue'; t.info = `${r.user} #${place}: ${name}`; save(t)
      })
      try { await d } finally { clearTimeout(giveUp) }
      t.state = 'done'; t.progress = 1; t.file = file; save(t)
      return
    } catch (e) {
      fs.rmSync(path.join(cfg.downloadDir, name), { force: true }) // partial file
      why = aborted || `${r.user}: ${e.message}`
      t.info = `${why}, trying next`
    }
  }
  if (t.deleted) return
  if (c !== client) return requeue()
  giveUpOn(t, 'failed', why)
}

function giveUpOn(t, state, why) {
  t.attempts++
  if (t.attempts < ATTEMPTS) {
    const at = new Date(Date.now() + RETRY_DELAY)
    t.state = 'retry'; t.info = `${why}; attempt ${t.attempts + 1}/${ATTEMPTS} at ${at.toTimeString().slice(0, 5)}`
    setTimeout(() => { if (t.state === 'retry') { t.state = 'pending'; save(t); pump() } }, RETRY_DELAY)
  } else { t.state = state; t.info = `${why} (${t.attempts} attempts)` }
  save(t)
}

function pump() {
  if (!status.startsWith('online')) return
  // patient (last-attempt) tracks just sit in peer queues, so they don't take a worker
  for (const t of tracks.filter(t => t.state === 'pending' && t.attempts >= ATTEMPTS - 1))
    fetchTrack(t, true).catch(e => { t.state = 'error'; t.info = e.message; save(t) })
  while (running < PARALLEL) {
    const t = tracks.find(t => t.state === 'pending')
    if (!t) return
    running++
    fetchTrack(t, false).catch(e => { t.state = 'error'; t.info = e.message; save(t) }).finally(() => { running--; pump() })
  }
}

const body = req => new Promise(r => { let s = ''; req.on('data', c => s += c); req.on('end', () => r(s ? JSON.parse(s) : {})) })
const json = (res, o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)) }

http.createServer(async (req, res) => {
  // static files: whitelist regex, so no path traversal
  const file = req.url === '/' ? 'index.html' : req.url.match(/^\/(style\.css|app\.js|lang\/[a-z]{2,3}(-[A-Za-z]{2,4})?\.json)$/)?.[1]
  if (file) {
    const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json' }
    res.setHeader('content-type', types[file.split('.').pop()] + '; charset=utf-8')
    return fs.createReadStream(path.join(__dirname, file)).on('error', () => { res.statusCode = 404; res.end() }).pipe(res)
  }
  if (req.url === '/state') return json(res, { status, tracks, langs: fs.readdirSync(path.join(__dirname, 'lang')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), cfg: { ...cfg, pass: undefined, hasPass: !!cfg.pass } })
  if (req.method !== 'POST') { res.statusCode = 404; return res.end() }
  const b = await body(req)
  if (req.url === '/config') {
    if (!b.pass) delete b.pass // empty field = keep the saved password
    const relogin = ['user', 'pass', 'shareDir'].some(k => k in b && b[k] !== cfg[k]) || !status.startsWith('online')
    cfg = { ...cfg, ...b }
    fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2))
    if (relogin) connect() // download folder / FLAC preference apply right away, no need to drop the session
    return json(res, { ok: true, relogin })
  } else if (req.url === '/tracks') {
    const ins = db.prepare('INSERT OR IGNORE INTO tracks (q) VALUES (?) RETURNING *') // same line twice = one track
    let lines = []
    try {
      for (const l of b.list.split('\n').map(s => s.trim()).filter(Boolean))
        lines.push(...(/^https?:\/\//.test(l) ? await playlistTracks(l) : [l]))
    } catch (e) { return json(res, { error: e.message }) }
    let added = 0
    for (const q of lines) {
      const row = ins.get(q)
      if (row) { tracks.push({ ...row, progress: 0 }); added++ }
    }
    pump()
    return json(res, { added, skipped: lines.length - added })
  } else if (req.url === '/retry') {
    tracks.forEach(t => { if (['failed', 'not found', 'error', 'retry'].includes(t.state)) { t.state = 'pending'; save(t) } })
    pump()
  } else if (req.url === '/delete') {
    // from the list and the db only; a file already downloaded stays on disk
    const i = tracks.findIndex(t => t.id === b.id)
    if (i >= 0) { const [t] = tracks.splice(i, 1); t.deleted = true; t.state = 'deleted'; t.ac?.abort() }
    db.prepare('DELETE FROM tracks WHERE id = ?').run(b.id)
  }
  json(res, { ok: true })
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`))

if (cfg.user) connect()
