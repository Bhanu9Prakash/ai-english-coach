import { buildVariants } from '../src/engines/tutor'

const samples = [
  'Kindly do the needful regarding the deployment and revert back at the earliest, I am having some doubt about the timeline.',
  'I think this thing is good but there can be some problems.',
  'Yesterday I didn\'t went to the review because I was having some other works.',
  'The meeting was very important but we didn\'t decided anything.',
]
for (const s of samples) {
  const v = buildVariants(s)
  console.log('\n--- ' + s)
  console.log('  natural      :', v.natural)
  console.log('  professional :', v.professional)
  console.log('  precise      :', v.precise)
  for (const c of v.changes) console.log(`    [${c.kind}] "${c.from}" -> "${c.to}"`)
}
