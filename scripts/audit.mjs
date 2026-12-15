import { readFileSync, readdirSync } from 'node:fs'
import { parse, hex } from '../src/rom.js'
import { library } from '../src/library.js'

function scan(file) {
  const game = parse(new Uint8Array(readFileSync(file)))
  library(game)
  const { audit } = game
  console.log('\n' + file + ' · ' + game.finds.length + ' discoveries')
  for (const { kind, found, total } of audit.checks) {
    console.log(kind, found + '/' + total, 'records found by independent scan')
    if (found !== total) throw Error('Scan missed known ' + kind + ' records')
  }
  console.log(
    'Unconfirmed matches',
    audit.leads.length,
    audit.leads.map((s) => s.kind + ' $' + hex(s.pos)).join(' '),
  )
  console.log('Bytes', audit.totals)
  for (const { start, end, kind } of audit.ranges)
    if (kind === 'unknown')
      console.log('  $' + hex(start) + '–$' + hex(end - 1), end - start, 'unclassified bytes')
}
const paths = process.argv.slice(2)
for (const file of paths.length
  ? paths
  : readdirSync('game')
      .filter((f) => /\.(smc|sfc)$/i.test(f))
      .map((f) => 'game/' + f))
  scan(file)
