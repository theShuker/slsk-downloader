// Playlist link -> ["Artist - Title"]. No API keys: Spotify via its embed page (spotify-url-info),
// Apple Music via the JSON the playlist page ships in <script id="serialized-server-data">.
// ponytail: both are public-page scraping, capped around 100 tracks; use the official APIs if that's not enough
const { getTracks } = require('spotify-url-info')(fetch)

// "Song (feat. X) - Radio Edit" -> "Song": those extras are rarely in file names
const tidy = s => s.replace(/\s*[([](feat|ft|with)\b[^)\]]*[)\]]/gi, '')
  .replace(/\s+-\s+.*\b(remaster(ed)?|edit|version|mono|stereo)\b.*$/i, '').trim()

async function playlistTracks(url) {
  if (/open\.spotify\.com\//.test(url))
    return (await getTracks(url)).map(t => `${t.artist} - ${tidy(t.name)}`)
  if (/music\.apple\.com\//.test(url)) {
    const html = await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } })).text()
    const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/)
    if (!m) throw new Error('Apple Music page has no track data (private playlist?)')
    const out = new Set()
    ;(function walk(o) {
      if (Array.isArray(o)) return o.forEach(walk)
      if (!o || typeof o !== 'object') return
      if (o.contentDescriptor?.kind === 'song' && o.title && o.artistName) out.add(`${o.artistName} - ${tidy(o.title)}`)
      Object.values(o).forEach(walk)
    })(JSON.parse(m[1]))
    return [...out]
  }
  throw new Error('only Spotify / Apple Music playlist links: ' + url)
}

module.exports = { playlistTracks, tidy }
