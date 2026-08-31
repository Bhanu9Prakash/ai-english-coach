import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Bookmark, Layers, Plus, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { Page } from '@/components/domain/AppShell'
import { ChartFrame } from '@/components/charts'
import { LEXICON, LEXICON_BY_ID } from '@/data/lexicon'
import { dueItems, memoryStrength } from '@/engines/review'
import {
  STATE_BLURB,
  STATE_LABEL,
  STATE_ORDER,
  isActive,
  stateIndex,
  vocabStats,
} from '@/engines/vocabulary'
import { formatRelative } from '@/lib/date'
import { speak, speechSupport } from '@/lib/speech'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { VocabularyItem, VocabState } from '@/types/model'

type View = 'yours' | 'passive' | 'saved' | 'discover'

const RAMP = ['var(--ramp-1)', 'var(--ramp-2)', 'var(--ramp-3)', 'var(--ramp-4)', 'var(--ramp-5)']

export default function Vocabulary() {
  const navigate = useNavigate()
  const toast = useToast()
  const data = useStore((s) => s.data)
  const addWord = useStore((s) => s.addWordToLearning)
  const removePhrase = useStore((s) => s.removePhrase)

  const [view, setView] = useState<View>('yours')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<VocabularyItem | null>(null)

  const stats = useMemo(() => vocabStats(data.vocabulary), [data.vocabulary])
  const due = dueItems(data.reviewItems).length

  const owned = useMemo(
    () =>
      Object.values(data.vocabulary)
        .map((m) => ({ mastery: m, item: LEXICON_BY_ID[m.wordId] }))
        .filter((x) => x.item)
        .sort((a, b) => stateIndex(b.mastery.state) - stateIndex(a.mastery.state)),
    [data.vocabulary],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = owned
    if (view === 'passive') list = owned.filter((x) => !isActive(x.mastery))
    if (q) list = list.filter((x) => x.item.word.toLowerCase().includes(q) || x.item.meaning.toLowerCase().includes(q))
    return list
  }, [owned, view, query])

  const discover = useMemo(() => {
    const q = query.trim().toLowerCase()
    return LEXICON.filter((v) => !data.vocabulary[v.id]).filter(
      (v) => !q || v.word.toLowerCase().includes(q) || v.meaning.toLowerCase().includes(q),
    )
  }, [data.vocabulary, query])

  const overused = Object.entries(data.overusedWords).sort((a, b) => b[1].count - a[1].count).slice(0, 3)

  return (
    <Page
      title="Vocabulary"
      description="Words you recognise are not the same as words you use. This tracks the journey from one to the other — and only production moves a word forward."
      action={
        due > 0 ? (
          <Button onClick={() => navigate('/review')} icon={<Layers size={16} strokeWidth={1.75} />}>
            {due} due for review
          </Button>
        ) : undefined
      }
    >
      <section className="grid gap-3 sm:grid-cols-3 mb-8">
        <Card className="p-5 sm:col-span-2">
          <ChartFrame
            title="Passive to active"
            summary={`${stats.active} of your ${stats.total} tracked words have crossed into active use. ${stats.spontaneous} have appeared unprompted.`}
            table={{
              columns: ['Stage', 'Words', 'What it means'],
              rows: STATE_ORDER.map((s) => [STATE_LABEL[s], stats.byState[s], STATE_BLURB[s]]),
            }}
            headingLevel="h2"
          >
            <StageBar stats={stats} />
          </ChartFrame>
        </Card>
        <Card className="p-5">
          <p className="text-caption text-ink-2">Active vocabulary</p>
          <p className="text-display font-semibold text-ink mt-1 leading-none">{stats.active}</p>
          <p className="text-caption text-ink-3 mt-2 text-pretty">
            Words you have produced correctly with no prompt. This is the number that matters.
          </p>
          <hr className="my-4 border-[var(--border)]" />
          <div className="flex items-center justify-between">
            <span className="text-label text-ink-2">Understood but unused</span>
            <span className="text-label font-semibold text-ink tabular">{stats.passive}</span>
          </div>
          <p className="text-caption text-ink-3 mt-1.5 text-pretty">
            The fastest wins are here — you already know these.
          </p>
        </Card>
      </section>

      {overused.length > 0 && (
        <section className="mb-8">
          <h2 className="text-title-3 text-ink mb-1">Words you lean on</h2>
          <p className="text-body text-ink-2 mb-4 max-w-[62ch] text-pretty">
            Not banned — just imprecise. These come from your own speaking and writing.
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-3 list-none p-0 m-0">
            {overused.map(([word, info]) => {
              const alts = LEXICON.filter((v) => v.upgrades.some((u) => u.includes(word))).slice(0, 4)
              return (
                <li key={word}>
                  <Card className="p-4 h-full">
                    <p className="text-label font-medium text-ink">
                      “{word}” <span className="text-ink-3 tabular font-normal">×{info.count}</span>
                    </p>
                    {info.examples[0] && (
                      <p className="text-caption text-ink-3 mt-1.5 italic learner-text line-clamp-2">
                        “{info.examples[0]}”
                      </p>
                    )}
                    {alts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {alts.map((a) => (
                          <button
                            key={a.id}
                            onClick={() => setSelected(a)}
                            aria-label={`Open ${a.word}`}
                            className="inline-flex items-center min-h-11 -my-1.5 px-0.5 rounded-[var(--radius-xs)]"
                          >
                            <Chip tone="accent" size="sm">{a.word}</Chip>
                          </button>
                        ))}
                      </div>
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Tabs
          tabs={[
            { id: 'yours' as const, label: 'Your words', count: owned.length },
            { id: 'passive' as const, label: 'Not active yet', count: stats.passive },
            { id: 'saved' as const, label: 'Saved phrases', count: data.savedPhrases.length },
            { id: 'discover' as const, label: 'Discover', count: discover.length },
          ]}
          value={view}
          onChange={setView}
        />
        <div className="flex-1 min-w-[12rem] max-w-xs">
          <Input
            aria-label="Search vocabulary"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {view === 'saved' ? (
        data.savedPhrases.length === 0 ? (
          <EmptyState
            icon={<Bookmark size={18} strokeWidth={1.75} />}
            title="No saved phrases yet"
            body="Phrases you save from Say It Better and from coach conversations appear here, and come back in your review queue until you use them naturally."
            action={<Button asChildTo="/say-it-better">Open Say It Better</Button>}
          />
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2 list-none p-0 m-0">
            {data.savedPhrases.map((p) => (
              <li key={p.id}>
                <Card className="p-4 h-full">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-body-lg text-ink learner-text">{p.phrase}</p>
                    <button
                      onClick={() => { removePhrase(p.id); toast('Removed from your saved phrases.') }}
                      className="text-caption text-ink-3 hover:text-[var(--critical)] shrink-0 min-h-9 px-1"
                    >
                      Remove
                    </button>
                  </div>
                  <p className="text-caption text-ink-2 mt-1.5 text-pretty">{p.meaning}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <Chip size="sm">{p.register}</Chip>
                    {p.timesReused > 0 ? (
                      <Chip tone="good" size="sm">Reused {p.timesReused}×</Chip>
                    ) : (
                      <span className="text-caption text-ink-3">Saved {formatRelative(p.at)}</span>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )
      ) : view === 'discover' ? (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 list-none p-0 m-0">
          {discover.map((v) => (
            <li key={v.id}>
              <Card className="p-4 h-full flex flex-col">
                <button onClick={() => setSelected(v)} className="text-left flex-1">
                  <p className="text-title-3 text-ink">{v.word}</p>
                  <p className="text-caption text-ink-2 mt-1 text-pretty">{v.meaning}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    <Chip size="sm">{v.cefr}</Chip>
                    <Chip size="sm">{v.register}</Chip>
                  </div>
                </button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  icon={<Plus size={14} strokeWidth={2} />}
                  onClick={() => { addWord(v.id, 'curriculum'); toast(`“${v.word}” added — it will appear in practice.`, 'success') }}
                >
                  Start learning
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={18} strokeWidth={1.75} />}
          title={view === 'passive' ? 'Nothing waiting to be activated' : 'No words tracked yet'}
          body={
            view === 'passive'
              ? 'Every word you are tracking has already been produced without help. Add more from Discover to keep the queue moving.'
              : 'Words you save, and words your coach notices you avoiding, will appear here with their journey from recognition to real use.'
          }
          action={<Button onClick={() => setView('discover')}>Browse words</Button>}
        />
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 list-none p-0 m-0">
          {filtered.map(({ item, mastery }) => {
            const review = data.reviewItems.find((r) => r.refId === item.id)
            const strength = review ? memoryStrength(review) : 0
            const idx = stateIndex(mastery.state)
            return (
              <li key={item.id}>
                <button onClick={() => setSelected(item)} className="w-full h-full text-left">
                  <Card interactive className="p-4 h-full">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-title-3 text-ink">{item.word}</p>
                      {mastery.spontaneousUses > 0 && (
                        <Chip tone="good" size="sm">{mastery.spontaneousUses}× unprompted</Chip>
                      )}
                    </div>
                    <p className="text-caption text-ink-2 mt-1 text-pretty line-clamp-2">{item.meaning}</p>

                    <div className="mt-3">
                      <div className="flex gap-0.5" aria-label={`Stage: ${STATE_LABEL[mastery.state]}`}>
                        {STATE_ORDER.map((_, i) => (
                          <span
                            key={i}
                            className={cn('h-1 flex-1 rounded-full')}
                            style={{ background: i <= idx ? RAMP[Math.min(4, Math.floor(i / 2))] : 'var(--surface-2)' }}
                          />
                        ))}
                      </div>
                      <p className="text-caption text-ink-3 mt-1.5">{STATE_LABEL[mastery.state]}</p>
                    </div>

                    {review && (
                      <p className="text-caption text-ink-3 mt-2">
                        Memory strength {Math.round(strength * 100)}%
                      </p>
                    )}
                  </Card>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <WordSheet
        item={selected}
        onClose={() => setSelected(null)}
        onAdd={(id) => { addWord(id); toast('Added to your vocabulary.', 'success') }}
        state={selected ? data.vocabulary[selected.id]?.state : undefined}
      />
    </Page>
  )
}

function StageBar({ stats }: { stats: ReturnType<typeof vocabStats> }) {
  const groups: { label: string; states: VocabState[]; color: string }[] = [
    { label: 'Recognition', states: ['encountered', 'recognized', 'understood'], color: 'var(--ramp-1)' },
    { label: 'Attempting', states: ['attempted', 'used_with_help'], color: 'var(--ramp-2)' },
    { label: 'Producing', states: ['used_unaided', 'used_across_contexts'], color: 'var(--ramp-3)' },
    { label: 'Yours', states: ['spontaneous', 'mastered'], color: 'var(--ramp-5)' },
  ]
  const counts = groups.map((g) => g.states.reduce((n, s) => n + stats.byState[s], 0))
  const total = counts.reduce((a, b) => a + b, 0) || 1

  return (
    <div>
      <div className="flex gap-[2px] h-6 rounded-[var(--radius-xs)] overflow-hidden">
        {groups.map((g, i) =>
          counts[i] > 0 ? (
            <div
              key={g.label}
              className="min-w-[3px] transition-[width] duration-[var(--dur-5)]"
              style={{ width: `${(counts[i] / total) * 100}%`, background: g.color }}
              title={`${g.label}: ${counts[i]}`}
            />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 list-none p-0 m-0">
        {groups.map((g, i) => (
          <li key={g.label} className="flex items-center gap-1.5 text-caption text-ink-2">
            <span className="size-2.5 rounded-[2px] shrink-0" style={{ background: g.color }} aria-hidden="true" />
            {g.label} <span className="tabular text-ink">{counts[i]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function WordSheet({
  item,
  state,
  onClose,
  onAdd,
}: {
  item: VocabularyItem | null
  state?: VocabState
  onClose: () => void
  onAdd: (id: string) => void
}) {
  if (!item) return null
  return (
    <Sheet
      open={Boolean(item)}
      onClose={onClose}
      title={item.word}
      description={item.meaning}
      size="md"
      footer={
        !state ? (
          <Button full onClick={() => { onAdd(item.id); onClose() }}>Start learning this word</Button>
        ) : (
          <p className="text-caption text-ink-3 text-center">
            {STATE_BLURB[state]}
          </p>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="sm">{item.pos}</Chip>
          <Chip size="sm">{item.cefr}</Chip>
          <Chip size="sm">{item.register}</Chip>
          {state && <Chip tone="accent" size="sm">{STATE_LABEL[state]}</Chip>}
          {speechSupport.synthesis && (
            <button
              onClick={() => speak(item.word)}
              className="inline-flex items-center gap-1.5 text-caption text-ink-2 hover:text-ink min-h-9 px-1"
            >
              <Volume2 size={14} strokeWidth={1.75} />
              {item.pronunciation}
            </button>
          )}
        </div>

        <section>
          <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">
            How it is actually used
          </h3>
          <p className="text-caption text-ink-3 mb-2.5 text-pretty">
            Words live in chunks. These pairings are what make it usable, not the definition.
          </p>
          <ul className="flex flex-wrap gap-1.5 list-none p-0 m-0">
            {item.collocations.map((c) => (
              <li key={c}><Chip tone="accent" size="sm">{c}</Chip></li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">In a sentence</h3>
          <ul className="space-y-2 list-none p-0 m-0">
            {item.examples.map((e) => (
              <li key={e} className="text-body text-ink learner-text">{e}</li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Nuance</h3>
          <p className="text-body text-ink-2 text-pretty">{item.nuance}</p>
        </section>

        {item.upgrades.length > 0 && (
          <section>
            <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Use instead of</h3>
            <div className="flex flex-wrap gap-1.5">
              {item.upgrades.map((u) => (
                <Chip key={u} size="sm">{u}</Chip>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-2 gap-4">
          {item.synonyms.length > 0 && (
            <section>
              <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Similar</h3>
              <p className="text-body text-ink-2">{item.synonyms.join(', ')}</p>
            </section>
          )}
          {item.antonyms.length > 0 && (
            <section>
              <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Opposite</h3>
              <p className="text-body text-ink-2">{item.antonyms.join(', ')}</p>
            </section>
          )}
        </div>
      </div>
    </Sheet>
  )
}
