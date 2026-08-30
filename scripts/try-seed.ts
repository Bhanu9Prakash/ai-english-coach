import { buildDemoState } from '../src/data/seed'
import { speakingComparison, buildWeeklyReport, skillMomentum } from '../src/engines/progress'
import { buildDailyPlan } from '../src/engines/curriculum'
import { vocabStats } from '../src/engines/vocabulary'
import { dueItems } from '../src/engines/review'

const s = buildDemoState()
console.log('streak:', JSON.stringify(s.streak))
console.log('vocab:', JSON.stringify(vocabStats(s.vocabulary)))
console.log('due reviews:', dueItems(s.reviewItems).length, 'of', s.reviewItems.length)
console.log('xp:', s.xp.reduce((n, x) => n + x.amount, 0), '| sessions:', s.sessions.length, '| snapshots:', s.snapshots.length)
const cmp = speakingComparison(s)
console.log('speaking comparison over', cmp?.days, 'days:', JSON.stringify(cmp?.deltas))
console.log('momentum:', JSON.stringify(skillMomentum(s)))
const r = buildWeeklyReport(s)
console.log('weekly:', r.speakingMinutes, 'spk /', r.practiceMinutes, 'min | acc', r.grammarAccuracyStart, '->', r.grammarAccuracyEnd, '| filler', r.fillerChangePct + '%')
console.log('  overused:', r.vocabularyOpportunity.overused, '->', r.vocabularyOpportunity.alternatives.join(', '))
console.log('  next:', r.nextFocus.join(' · '))
console.log('\nPLAN (15 min):')
for (const a of buildDailyPlan(s, 15)) console.log(`  [${a.estimatedMinutes}m] ${a.title}\n      ${a.rationale}`)
