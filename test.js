const assert = require('assert')
const { matches, clean } = require('./match')

const ok = [
  ['Formula - dance machine', '@@x\\Music\\Formula\\Dance Machine.mp3'],
  ['Amplify & metal work - sound the alarm', 'a\\01._Amplify_and_Metal_Work-Sound_The_Alarm.flac'],
  ['Crystal clear - kung fu hustle', 'Music\\Crystal Clear\\Album\\03 - Kung Fu Hustle.mp3'],
  ['T-lex - rattlesnake', 'x\\[01][T-Lex][Rattlesnake].mp3'],
  ['Burr oak - supreme entity ?', 'x\\Burr Oak - Supreme Entity.flac'],
  ['Upgrade & basstripper - do you', 'x\\Upgrade (UK) & Basstripper - Do You.mp3'],
  ['Gino & sub zero - champion', 'x\\01-sub_zero_and_gino-champion__original_mix-l4l.flac'],
  ['Ominous & gear - focus', 'x\\04. Ominous, Gear - Focus.flac'],
  ['Jessee - cry for you', 'x\\Jessee - Cry For You (Original Mix) [www.dj-promo.org].mp3'],
]
const bad = [
  ['Formula - dance machine', 'Dance Machine Vol 2\\19 - DJ Visage - Formula.mp3'],
  ['a little sound - memories ✅', 'Sound Collection\\A\\16 - SWEET LITTLE MEMORIES BGM.flac'],
  ['1991 - if only', 'Music\\1991\\13. Rod Stewart - If Only.flac'],
  ['1991 - yeah yeah', '1991\\06-Say Yeah!.flac'],
  ['neonlight - freedom', 'Other Artist\\14. Freedom.flac'],
]
for (const [q, f] of ok) assert(matches(q, f), `should match: ${q} | ${f}`)
for (const [q, f] of bad) assert(!matches(q, f), `should NOT match: ${q} | ${f}`)
assert.equal(clean('rootkit - do it ✅ 2nd drop'), 'rootkit - do it')
assert.equal(clean('spor - strange heart ✅ 2nd drop!'), 'spor - strange heart')
assert.equal(clean('Andy C - Who Like The What? Extended Mix ✅'), 'Andy C - Who Like The What?')
assert(matches('K Motionz - Generator Original Mix ✅', 'x\\K Motionz - Generator.flac'))
const { tidy } = require('./playlist')
assert.equal(tidy('Shanice (feat. Dr Ofori)'), 'Shanice')
assert.equal(tidy('Yesterday - Remastered 2009'), 'Yesterday')
assert.equal(tidy('Song - Radio Edit'), 'Song')
assert.equal(tidy('Kallisto - VIP'), 'Kallisto - VIP')
console.log('ok')
