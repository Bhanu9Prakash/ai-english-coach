/**
 * Text primitives for the language analysis engine.
 *
 * Everything here is deterministic and dependency-free. These are the measures
 * the whole product is built on, so they need to be honest: no metric here is
 * faked or randomised.
 */

export interface Token {
  raw: string
  lower: string
  start: number
  end: number
}

export interface Sentence {
  text: string
  start: number
  end: number
  tokens: Token[]
}

const WORD_RE = /[A-Za-z][A-Za-z'’-]*/g

export function tokenize(text: string): Token[] {
  const out: Token[] = []
  let m: RegExpExecArray | null
  WORD_RE.lastIndex = 0
  while ((m = WORD_RE.exec(text))) {
    out.push({
      raw: m[0],
      lower: m[0].toLowerCase().replace(/’/g, "'"),
      start: m.index,
      end: m.index + m[0].length,
    })
  }
  return out
}

/** Sentence split that tolerates the way people actually type and speak. */
export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = []
  const re = /[^.!?…]+(?:[.!?…]+|$)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const raw = m[0]
    if (!raw.trim()) continue
    const lead = raw.length - raw.trimStart().length
    const start = m.index + lead
    const trimmed = raw.trim()
    out.push({
      text: trimmed,
      start,
      end: start + trimmed.length,
      tokens: tokenize(trimmed).map((t) => ({
        ...t,
        start: t.start + start,
        end: t.end + start,
      })),
    })
  }
  return out
}

export function wordCount(text: string): number {
  return tokenize(text).length
}

/* -------------------------------------------------------------- diversity - */

/** Type-token ratio. Simple, but length-sensitive — use with MTLD. */
export function typeTokenRatio(tokens: Token[]): number {
  if (!tokens.length) return 0
  const types = new Set(tokens.map((t) => t.lower))
  return types.size / tokens.length
}

/**
 * MTLD (Measure of Textual Lexical Diversity), bidirectional.
 * Length-robust, which matters because we compare a 60-second diagnostic sample
 * against a five-minute conversation and the comparison has to be fair.
 */
export function mtld(tokens: Token[], threshold = 0.72): number {
  if (tokens.length < 12) return tokens.length ? typeTokenRatio(tokens) * 40 : 0
  const run = (words: string[]): number => {
    let factors = 0
    let types = new Set<string>()
    let count = 0
    for (const w of words) {
      count++
      types.add(w)
      const ttr = types.size / count
      if (ttr <= threshold) {
        factors++
        types = new Set()
        count = 0
      }
    }
    if (count > 0) {
      const ttr = types.size / count
      factors += (1 - ttr) / (1 - threshold)
    }
    return factors > 0 ? words.length / factors : words.length
  }
  const words = tokens.map((t) => t.lower)
  return (run(words) + run([...words].reverse())) / 2
}

/* --------------------------------------------------------------- fillers -- */

export const FILLERS = [
  'um', 'uh', 'erm', 'ah', 'hmm', 'er', 'like', 'basically', 'actually',
  'literally', 'you know', 'i mean', 'sort of', 'kind of', 'kinda', 'sorta',
  'well', 'so yeah', 'right', 'okay so',
]

/** "like" and "actually" are only fillers in filler position — check context. */
const CONTEXTUAL_FILLERS = new Set(['like', 'well', 'right', 'actually', 'literally'])

export interface FillerHit {
  word: string
  start: number
  end: number
}

export function findFillers(text: string): FillerHit[] {
  const hits: FillerHit[] = []
  const lower = text.toLowerCase()
  for (const f of FILLERS) {
    const re = new RegExp(`(^|[^a-z])${f.replace(/ /g, '\\s+')}([^a-z]|$)`, 'gi')
    let m: RegExpExecArray | null
    while ((m = re.exec(lower))) {
      const start = m.index + m[1].length
      const end = start + f.length
      if (CONTEXTUAL_FILLERS.has(f)) {
        const before = lower.slice(Math.max(0, start - 24), start).trim()
        const after = lower.slice(end, end + 24).trim()
        // A filler sits beside a boundary or a pause, not inside a comparison.
        const boundary = before === '' || /[,.;:!?]$/.test(before) || /^[,.]/.test(after)
        if (f === 'like' && /\b(feel|look|sound|seem|felt|looks|sounds|seems|is|are|was|were)\s*$/.test(before)) continue
        if (!boundary && f !== 'actually' && f !== 'basically' && f !== 'literally') continue
      }
      hits.push({ word: f, start, end })
      re.lastIndex = end
    }
  }
  return hits.sort((a, b) => a.start - b.start)
}

export const HEDGES = [
  'maybe', 'perhaps', 'i think', 'i guess', 'probably', 'sort of', 'a bit',
  'somewhat', 'i suppose', 'more or less', 'or something',
]

export function countHedges(text: string): number {
  const lower = text.toLowerCase()
  return HEDGES.reduce((n, h) => {
    const re = new RegExp(`\\b${h.replace(/ /g, '\\s+')}\\b`, 'g')
    return n + (lower.match(re)?.length ?? 0)
  }, 0)
}

/* ---------------------------------------------------------- disfluencies -- */

/** Immediate word or short-phrase repetition: "I I think", "we can we can". */
export function countRepetitions(tokens: Token[]): number {
  let n = 0
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].lower === tokens[i - 1].lower && tokens[i].lower.length > 1) n++
  }
  for (let i = 3; i < tokens.length; i++) {
    if (
      tokens[i].lower === tokens[i - 2].lower &&
      tokens[i - 1].lower === tokens[i - 3].lower
    ) n++
  }
  return n
}

const SELF_CORRECTION_RE =
  /\b(sorry|i mean|no wait|or rather|let me rephrase|what i meant|actually no|i should say)\b/gi

export function countSelfCorrections(text: string): number {
  return text.match(SELF_CORRECTION_RE)?.length ?? 0
}

/** Trailing incomplete thoughts — a sentence with no verb, or an abandoned clause. */
export function countIncompleteSentences(sentences: Sentence[]): number {
  let n = 0
  for (const s of sentences) {
    if (s.tokens.length < 3) continue
    if (!hasVerb(s.tokens)) n++
    else if (/\b(and|but|because|so|which|that|when|if)\s*$/i.test(s.text)) n++
  }
  return n
}

const VERB_HINTS = new Set([
  'is','am','are','was','were','be','been','being','do','does','did','have','has',
  'had','will','would','can','could','should','shall','may','might','must','get',
  'got','go','went','make','made','say','said','think','thought','know','knew',
  'want','need','take','took','see','saw','come','came','use','used','find','found',
  'give','gave','tell','told','work','worked','try','tried','ask','asked','feel',
  'felt','become','became','leave','left','put','mean','meant','keep','kept','let',
  'begin','began','seem','help','talk','turn','start','started','show','showed',
  'hear','heard','play','run','ran','move','moved','live','lived','believe','bring',
  'brought','happen','happened','write','wrote','provide','sit','stand','lose','lost',
  'pay','paid','meet','met','include','continue','set','learn','learned','change',
  'lead','led','understand','understood','watch','follow','stop','create','speak',
  'spoke','read','allow','add','spend','spent','grow','grew','open','walk','win',
  'won','offer','remember','consider','appear','buy','bought','wait','serve','die',
  'send','sent','build','built','stay','fall','fell','cut','reach','kill','remain',
])

export function hasVerb(tokens: Token[]): boolean {
  return tokens.some(
    (t) => VERB_HINTS.has(t.lower) || /(?:ed|ing|s)$/.test(t.lower) && t.lower.length > 4,
  )
}

/* ------------------------------------------------------------- structure -- */

const SUBORDINATORS = [
  'although','though','because','since','while','whereas','unless','until','after',
  'before','if','when','whenever','wherever','whether','as','once','so that',
  'even though','in order to','provided that','given that','despite','in case',
]

const CONNECTIVES = [
  'however','therefore','moreover','furthermore','nevertheless','nonetheless',
  'consequently','meanwhile','additionally','in contrast','on the other hand',
  'for example','for instance','in particular','as a result','that said',
  'in other words','to be specific','overall','in summary','first','second',
  'finally','then','also','besides','instead','similarly','likewise','ultimately',
]

const RELATIVES = ['which', 'who', 'whom', 'whose', 'that']

export function countMatches(text: string, phrases: string[]): number {
  const lower = text.toLowerCase()
  return phrases.reduce((n, p) => {
    const re = new RegExp(`\\b${p.replace(/ /g, '\\s+')}\\b`, 'g')
    return n + (lower.match(re)?.length ?? 0)
  }, 0)
}

export function foundMatches(text: string, phrases: string[]): string[] {
  const lower = text.toLowerCase()
  return phrases.filter((p) => new RegExp(`\\b${p.replace(/ /g, '\\s+')}\\b`).test(lower))
}

/** Clauses per sentence — the cleanest proxy we have for syntactic complexity. */
export function clauseDensity(sentences: Sentence[], text: string): number {
  if (!sentences.length) return 0
  const subs = countMatches(text, SUBORDINATORS)
  const rels = countMatches(text, RELATIVES)
  const coord = countMatches(text, ['and', 'but', 'or', 'so', 'yet'])
  return 1 + (subs + rels * 0.8 + coord * 0.4) / sentences.length
}

export function subordinationCount(text: string): number {
  return countMatches(text, SUBORDINATORS)
}

export function connectiveList(text: string): string[] {
  return foundMatches(text, CONNECTIVES)
}

export function relativeClauseCount(text: string): number {
  return countMatches(text, RELATIVES)
}

export function sentenceLengthStats(sentences: Sentence[]): { mean: number; variance: number } {
  const lens = sentences.map((s) => s.tokens.length).filter((n) => n > 0)
  if (!lens.length) return { mean: 0, variance: 0 }
  const mean = lens.reduce((a, b) => a + b, 0) / lens.length
  const variance = lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length
  return { mean, variance }
}

/* ----------------------------------------------------------- frequency ---- */

/**
 * The ~230 highest-frequency English words. Anything outside this list counts
 * toward "rare word share", our proxy for lexical reach.
 */
export const COMMON_WORDS = new Set(
  `the be to of and a in that have i it for not on with he as you do at this but his by
  from they we say her she or an will my one all would there their what so up out if about
  who get which go me when make can like time no just him know take people into year your
  good some could them see other than then now look only come its over think also back
  after use two how our work first well way even new want because any these give day most
  us is are was were been being has had did does am very really thing things nice big small
  maybe actually basically lot bad much many more less better best worse own same such where
  why here every those both few own too always never often sometimes really quite pretty
  something anything nothing everything someone anyone everyone nobody`
    .split(/\s+/)
    .filter(Boolean),
)

export function rareWordShare(tokens: Token[]): number {
  if (!tokens.length) return 0
  const rare = tokens.filter((t) => !COMMON_WORDS.has(t.lower) && t.lower.length > 3)
  return rare.length / tokens.length
}

/* ------------------------------------------------------------- utilities -- */

export function normalize(s: string): string {
  return s.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim()
}

export function stripPunctuation(s: string): string {
  return s.replace(/[.,!?;:"'’()\[\]—–-]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Similarity on content words — used to check whether a retry actually changed. */
export function overlapRatio(a: string, b: string): number {
  const A = new Set(tokenize(a).map((t) => t.lower))
  const B = new Set(tokenize(b).map((t) => t.lower))
  if (!A.size || !B.size) return 0
  let shared = 0
  A.forEach((w) => { if (B.has(w)) shared++ })
  return shared / Math.max(A.size, B.size)
}

export function containsWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es|ed|ing|ly)?\\b`, 'i').test(text)
}

export function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n))
}

export function round(n: number, dp = 0): number {
  const f = 10 ** dp
  return Math.round(n * f) / f
}
