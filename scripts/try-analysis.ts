import { analyzeText } from '../src/engines/analysis'

const samples = [
  "Yesterday I didn't went because I was having some other works.",
  "I am engineer and I am working here since three years. My manager say me that the meeting was very important but I have a doubt about the timeline.",
  "I think this thing is good but there can be some problems. Basically the team don't have enough informations and we discussed about it many times.",
  "Although the migration was more complex than we expected, we finished it ahead of schedule because the team had already mapped every dependency, which meant the risky parts were identified early.",
]

for (const s of samples) {
  const r = analyzeText(s, { modality: 'text', expectedRegister: 'professional' })
  console.log('\n--- ' + s)
  console.log('summary:', r.summary)
  console.log('scores:', JSON.stringify(r.scores))
  console.log('metrics: mtld', r.metrics.mtld, '| meanLen', r.metrics.meanSentenceLength, '| clause', r.metrics.clauseDensity)
  for (const f of r.findings) console.log(`  [${f.class}/${f.category}] "${f.span}" -> "${f.suggestion}"  (${f.why.slice(0, 70)})`)
  console.log('  weak:', r.weakWords.map((w) => `${w.word}x${w.count}`).join(', ') || '-')
}
