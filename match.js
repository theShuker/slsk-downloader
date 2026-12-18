// "Artist - Title" query vs a peer path: every title word must be in the file name,
// every artist word somewhere in the path (artist is often only in the folder name).
const STOP = new Set(['and', 'feat', 'ft', 'the', 'original', 'mix'])
const words = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\.[a-z0-9]{2,4}$/, '').split(/[^\p{L}\p{N}]+/u).filter(w => w && !STOP.has(w))

// what goes to the network: no emoji, no personal notes like "2nd drop!", no "Original/Extended Mix"
const clean = q => q.replace(/[^\p{L}\p{N}\s&()'.,!?-]/gu, ' ')
  .replace(/\b\d+(st|nd|rd|th) drop\b!?/gi, ' ')
  .replace(/\(?\b(original|extended) mix\b\)?/gi, ' ')
  .replace(/\s+/g, ' ').trim()

function matches(query, file) {
  query = clean(query)
  const [artist, ...rest] = query.split(' - ')
  const title = rest.join(' - ')
  const base = file.split(/[\\/]/).pop()
  const name = ` ${words(base).join(' ')} `
  // each artist ("a & b", "a, b", "a x b", "a feat b") must appear as a whole phrase somewhere in the path
  const path = ` ${words(file).join(' ')} `
  const artists = artist.split(/\s*(?:&|,|\bx\b|\bvs\.?|\bfeat\.?|\bft\.?)\s*/i).map(a => words(a).join(' ')).filter(Boolean)
  const has = (hay, a) => hay.includes(` ${a} `)
  if (!artists.every(a => has(path, a))) return false
  if (!title) return true
  // file named "NN - Someone Else - Title": the artist part of the name must be ours (catches year folders like "1991")
  const segs = base.replace(/^\d{1,3}(\s*[-.]\s*|\s+)/, '').split(' - ')
  if (segs.length > 1 && !artists.some(a => has(` ${words(segs.slice(0, -1).join(' ')).join(' ')} `, a))) return false
  return has(name, words(title).join(' ')) // title as a phrase: "yeah yeah" is not "Say Yeah!
}

module.exports = { matches, clean }
