import type { FeedbackCategory, FeedbackClass, SkillId } from '@/types/model'
import { toBase } from './irregularVerbs'

/**
 * The rule pack behind the Language Analysis Engine.
 *
 * These target the errors this product's audience actually makes — people who
 * are fluent enough to work in English and still repeat the same twelve
 * patterns. Nothing here is a beginner drill.
 *
 * Every rule declares its FeedbackClass honestly. `incorrect` means the sentence
 * is ungrammatical. `unnatural` means it is grammatical but not what a native
 * speaker would say. `imprecise` means it works but a sharper word exists.
 * `optional` is taste. We never dress up taste as a rule.
 */
export interface GrammarRule {
  id: string
  label: string
  /** Human-readable pattern name, shown in error memory. */
  pattern: string
  category: FeedbackCategory
  class: FeedbackClass
  test: RegExp
  /** Replacement for the matched span. `$1`-style refs allowed, or a function. */
  fix: string | ((m: RegExpMatchArray) => string)
  why: string
  skills: SkillId[]
  priority: number
  /** Return false to suppress a match in context. */
  guard?: (m: RegExpMatchArray, text: string) => boolean
}

const G: SkillId[] = ['grammar']
const NP: SkillId[] = ['naturalness', 'professionalCommunication']
const C: SkillId[] = ['concision', 'clarity']

export const GRAMMAR_RULES: GrammarRule[] = [
  /* ------------------------------------------------------------- auxiliaries */
  {
    id: 'aux-did-past',
    label: 'Base verb after "did/didn\'t"',
    pattern: 'didn’t + past tense',
    category: 'auxiliaries',
    class: 'incorrect',
    test: /\b(did\s+not|didn'?t|did)\s+([a-z]+(?:ed|ent|ought|ame|ew|ook|aw|old|ent))\b/gi,
    fix: (m) => `${m[1]} ${toBase(m[2])}`,
    why: 'After "did" or "didn\'t", the main verb goes back to its base form.',
    skills: G,
    priority: 4,
  },
  {
    id: 'aux-did-irregular',
    label: 'Base verb after "did/didn\'t"',
    pattern: 'didn’t + past tense',
    category: 'auxiliaries',
    class: 'incorrect',
    test: /\b(did\s+not|didn'?t|did)\s+(went|came|saw|took|got|knew|made|said|had|gave|told|left|felt|brought|wrote|spoke|ran|met|paid|sent|built|lost|won|bought|taught|caught|sold|slept|drank|sang|began|held|heard|stood|understood|thought|found)\b/gi,
    fix: (m) => `${m[1]} ${toBase(m[2])}`,
    why: 'After "did" or "didn\'t", the main verb goes back to its base form.',
    skills: G,
    priority: 4,
  },
  {
    id: 'aux-modal-past',
    label: 'Base verb after a modal',
    pattern: 'modal + past tense',
    category: 'auxiliaries',
    class: 'incorrect',
    test: /\b(can|could|will|would|should|must|may|might)\s+(went|came|saw|took|made|said|gave|told|knew|had|got)\b/gi,
    fix: (m) => `${m[1]} ${toBase(m[2])}`,
    why: 'A modal verb is always followed by the base form.',
    skills: G,
    priority: 4,
  },
  {
    id: 'aux-have-past-simple',
    label: 'Past participle after "have"',
    pattern: 'have + past simple',
    category: 'tense',
    class: 'incorrect',
    test: /\b(have|has|had)\s+(went|came|saw|took|gave|wrote|spoke|ate|drank|began|broke|chose|drove|flew|forgot|got|knew|ran|rose|sang|swam|wore)\b/gi,
    fix: (m) => {
      const map: Record<string, string> = {
        went: 'gone', came: 'come', saw: 'seen', took: 'taken', gave: 'given',
        wrote: 'written', spoke: 'spoken', ate: 'eaten', drank: 'drunk',
        began: 'begun', broke: 'broken', chose: 'chosen', drove: 'driven',
        flew: 'flown', forgot: 'forgotten', got: 'got', knew: 'known',
        ran: 'run', rose: 'risen', sang: 'sung', swam: 'swum', wore: 'worn',
      }
      return `${m[1]} ${map[m[2].toLowerCase()] ?? m[2]}`
    },
    why: 'After "have/has/had", use the past participle, not the past simple.',
    skills: G,
    priority: 4,
  },

  /* ---------------------------------------------------------------- agreement */
  {
    id: 'agr-he-dont',
    label: 'Subject–verb agreement',
    pattern: 'he/she/it + don’t',
    category: 'agreement',
    class: 'incorrect',
    test: /\b(he|she|it|this|that)\s+(don'?t|do)\b/gi,
    fix: (m) => `${m[1]} ${/n'?t/.test(m[2]) ? "doesn't" : 'does'}`,
    why: 'Third-person singular takes "does" / "doesn\'t".',
    skills: G,
    priority: 4,
  },
  {
    id: 'agr-they-was',
    label: 'Subject–verb agreement',
    pattern: 'plural subject + was',
    category: 'agreement',
    class: 'incorrect',
    test: /\b(they|we|you|people|these|those)\s+was\b/gi,
    fix: (m) => `${m[1]} were`,
    why: 'Plural subjects take "were".',
    skills: G,
    priority: 4,
  },
  {
    id: 'agr-he-have',
    label: 'Subject–verb agreement',
    pattern: 'he/she/it + have',
    category: 'agreement',
    class: 'incorrect',
    test: /\b(he|she|it)\s+have\b/gi,
    fix: (m) => `${m[1]} has`,
    why: 'Third-person singular takes "has".',
    skills: G,
    priority: 4,
  },
  {
    id: 'agr-people-is',
    label: 'Subject–verb agreement',
    pattern: 'people is',
    category: 'agreement',
    class: 'incorrect',
    test: /\bpeople\s+(is|was|has)\b/gi,
    fix: (m) => `people ${({ is: 'are', was: 'were', has: 'have' } as Record<string, string>)[m[1].toLowerCase()]}`,
    why: '"People" is plural in English.',
    skills: G,
    priority: 4,
  },
  {
    id: 'agr-everyone-are',
    label: 'Subject–verb agreement',
    pattern: 'everyone are',
    category: 'agreement',
    class: 'incorrect',
    test: /\b(everyone|everybody|someone|somebody|nobody|each)\s+(are|were|have)\b/gi,
    fix: (m) => `${m[1]} ${({ are: 'is', were: 'was', have: 'has' } as Record<string, string>)[m[2].toLowerCase()]}`,
    why: '"Everyone", "somebody" and "each" are grammatically singular.',
    skills: G,
    priority: 3,
  },
  {
    id: 'agr-there-is-plural',
    label: '"There is" with a plural',
    pattern: 'there is + plural',
    category: 'agreement',
    class: 'incorrect',
    test: /\bthere'?s?\s+is\s+(?:many|several|two|three|four|five|a\s+few|some)\s+([a-z]+s)\b/gi,
    fix: (m) => m[0].replace(/\bis\b/i, 'are'),
    why: 'Use "there are" before a plural noun.',
    skills: G,
    priority: 3,
  },

  /* -------------------------------------------------------------- countability */
  {
    id: 'count-uncountable-plural',
    label: 'Uncountable noun made plural',
    pattern: 'plural on an uncountable noun',
    category: 'countability',
    class: 'incorrect',
    test: /\b(works|informations|advices|equipments|softwares|feedbacks|researches|knowledges|staffs|luggages|furnitures|homeworks|progresses|evidences|trainings|behaviours|behaviors|slangs|vocabularies)\b/gi,
    fix: (m) => {
      const w = m[1].toLowerCase()
      const map: Record<string, string> = { researches: 'research', progresses: 'progress' }
      return map[w] ?? w.replace(/s$/, '')
    },
    why: 'This noun is uncountable in English, so it has no plural form. Add a counter instead — "pieces of", "items of".',
    skills: G,
    priority: 3,
    guard: (m, text) => {
      // "works" is a real verb; only flag the noun reading.
      if (/^works$/i.test(m[1])) {
        const before = text.slice(Math.max(0, (m.index ?? 0) - 24), m.index ?? 0).toLowerCase()
        return /\b(some|other|many|few|the|my|his|her|their|our|lot of|of)\s*$/.test(before)
      }
      return true
    },
  },
  {
    id: 'count-many-uncountable',
    label: '"Much" vs "many"',
    pattern: 'many + uncountable',
    category: 'countability',
    class: 'incorrect',
    test: /\bmany\s+(information|advice|work|research|feedback|progress|equipment|furniture|luggage|knowledge|money|time|evidence)\b/gi,
    fix: (m) => `much ${m[1]}`,
    why: 'Uncountable nouns take "much", not "many".',
    skills: G,
    priority: 3,
  },
  {
    id: 'count-less-countable',
    label: '"Fewer" vs "less"',
    pattern: 'less + countable plural',
    category: 'countability',
    class: 'incorrect',
    test: /\bless\s+(people|bugs|errors|items|things|words|meetings|tasks|files|users|customers|options|features|days|hours|steps)\b/gi,
    fix: (m) => `fewer ${m[1]}`,
    why: 'Countable nouns take "fewer"; "less" is for uncountable amounts.',
    skills: G,
    priority: 2,
  },
  {
    id: 'count-one-of-singular',
    label: '"One of the" + plural',
    pattern: 'one of the + singular',
    category: 'countability',
    class: 'incorrect',
    test: /\bone of the\s+([a-z]+(?<!s))\s/gi,
    fix: (m) => `one of the ${m[1]}s `,
    why: '"One of the…" always takes a plural noun — you are picking one out of a group.',
    skills: G,
    priority: 3,
    guard: (m) => !/(best|worst|most|main|first|last|only|same|other|new|old|big|small)$/i.test(m[1]),
  },

  /* ----------------------------------------------------------------- articles */
  {
    id: 'art-missing-profession',
    label: 'Missing article before a role',
    pattern: 'missing "a/an" before a singular role',
    category: 'articles',
    class: 'incorrect',
    test: /\b(i\s*am|i'?m|he\s+is|she\s+is|he'?s|she'?s|was|became|as)\s+(engineer|developer|designer|manager|teacher|student|doctor|lawyer|nurse|consultant|analyst|architect|researcher|writer|founder|accountant|scientist)\b/gi,
    fix: (m) => `${m[1]} ${/^[aeiou]/i.test(m[2]) ? 'an' : 'a'} ${m[2]}`,
    why: 'A singular countable noun needs an article. Say "a developer", not "developer".',
    skills: G,
    priority: 4,
  },
  {
    id: 'art-missing-generic',
    label: 'Missing article',
    pattern: 'missing article before a singular noun',
    category: 'articles',
    class: 'incorrect',
    test: /\b(i\s+have|we\s+have|there\s+is|i\s+need|i\s+want|i\s+found|i\s+got)\s+(meeting|problem|question|idea|call|deadline|issue|solution|plan|document|report|ticket|bug|reason)\b/gi,
    fix: (m) => `${m[1]} a ${m[2]}`,
    why: 'A singular countable noun needs "a", "the", or a possessive in front of it.',
    skills: G,
    priority: 4,
  },
  {
    id: 'art-a-vowel',
    label: '"A" before a vowel sound',
    pattern: 'a + vowel',
    category: 'articles',
    class: 'incorrect',
    test: /\ba\s+([aeiou][a-z]+)\b/gi,
    fix: (m) => `an ${m[1]}`,
    why: 'Use "an" before a vowel sound.',
    skills: G,
    priority: 2,
    guard: (m) => !/^(one|once|unique|university|user|useful|unit|european|uniform|union|url|ui|ux|eu)/i.test(m[1]),
  },
  {
    id: 'art-the-generic-plural',
    label: 'Unnecessary "the"',
    pattern: 'the + generic plural',
    category: 'articles',
    class: 'unnatural',
    test: /\bthe\s+(people|companies|developers|engineers|students|managers|customers|users)\s+(are|generally|usually|often|tend|prefer|like|want)\b/gi,
    fix: (m) => `${m[1]} ${m[2]}`,
    why: 'When you mean people in general, drop "the".',
    skills: [...G, 'naturalness'],
    priority: 2,
  },

  /* ------------------------------------------------------------- prepositions */
  {
    id: 'prep-discuss-about',
    label: '"Discuss" takes no preposition',
    pattern: 'discuss about',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bdiscuss(ed|ing|es)?\s+about\b/gi,
    fix: (m) => `discuss${m[1] ?? ''}`,
    why: '"Discuss" is already transitive — you discuss something, not about something.',
    skills: G,
    priority: 3,
  },
  {
    id: 'prep-explain-me',
    label: '"Explain to me"',
    pattern: 'explain me',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bexplain\s+(me|us|him|her|them)\b/gi,
    fix: (m) => `explain to ${m[1]}`,
    why: '"Explain" needs "to" before the person: explain it to me.',
    skills: G,
    priority: 3,
  },
  {
    id: 'prep-married-with',
    label: '"Married to"',
    pattern: 'married with',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bmarried\s+with\b/gi,
    fix: 'married to',
    why: 'You are married *to* someone.',
    skills: G,
    priority: 2,
  },
  {
    id: 'prep-depend-of',
    label: '"Depends on"',
    pattern: 'depend of/from',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bdepend(s|ed|ing)?\s+(of|from)\b/gi,
    fix: (m) => `depend${m[1] ?? ''} on`,
    why: 'It always "depends on" something.',
    skills: G,
    priority: 3,
  },
  {
    id: 'prep-good-in',
    label: '"Good at"',
    pattern: 'good in',
    category: 'prepositions',
    class: 'incorrect',
    test: /\b(good|bad|great|skilled|terrible)\s+in\s+(?!the\b|a\b|my\b)([a-z]+ing|maths|math|english|design|writing)\b/gi,
    fix: (m) => `${m[1]} at ${m[2]}`,
    why: 'You are good *at* a skill.',
    skills: G,
    priority: 2,
  },
  {
    id: 'prep-interested-about',
    label: '"Interested in"',
    pattern: 'interested about/for',
    category: 'prepositions',
    class: 'incorrect',
    test: /\binterested\s+(about|for|on)\b/gi,
    fix: 'interested in',
    why: 'The fixed pairing is "interested in".',
    skills: G,
    priority: 2,
  },
  {
    id: 'prep-in-weekday',
    label: 'Preposition of time',
    pattern: 'in + weekday',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bin\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
    fix: (m) => `on ${m[1]}`,
    why: 'Days take "on"; months and years take "in".',
    skills: G,
    priority: 3,
  },
  {
    id: 'prep-arrive-to',
    label: '"Arrive at / in"',
    pattern: 'arrive to',
    category: 'prepositions',
    class: 'incorrect',
    test: /\barrive(d|s)?\s+to\b/gi,
    fix: (m) => `arrive${m[1] ?? ''} at`,
    why: 'You arrive *at* a place or *in* a city — never "arrive to".',
    skills: G,
    priority: 2,
  },
  {
    id: 'prep-since-duration',
    label: '"For" with a duration',
    pattern: 'since + duration',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bsince\s+((?:two|three|four|five|six|seven|eight|nine|ten|\d+|a|one)\s+(?:years?|months?|weeks?|days?|hours?))\b/gi,
    fix: (m) => `for ${m[1]}`,
    why: '"Since" marks a starting point ("since 2019"); "for" marks a length of time ("for three years").',
    skills: G,
    priority: 3,
  },
  {
    id: 'prep-comprise-of',
    label: '"Comprises" takes no "of"',
    pattern: 'comprise of',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bcompris(e|es|ed|ing)\s+of\b/gi,
    fix: (m) => `compris${m[1]}`,
    why: 'Either "comprises X" or "is composed of X" — not "comprises of".',
    skills: G,
    priority: 2,
  },
  {
    id: 'prep-cope-up',
    label: '"Cope with"',
    pattern: 'cope up with',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bcope\s+up\s+with\b/gi,
    fix: 'cope with',
    why: 'The verb is "cope with" — no "up".',
    skills: G,
    priority: 2,
  },

  /* ------------------------------------------------------- infinitive/gerund */
  {
    id: 'ing-enjoy-to',
    label: 'Gerund after certain verbs',
    pattern: 'verb + to + infinitive (needs -ing)',
    category: 'infinitive-gerund',
    class: 'incorrect',
    test: /\b(enjoy|avoid|suggest|consider|finish|practice|practise|mind|recommend|imagine|risk|keep|admit|deny)(s|ed|ing)?\s+to\s+([a-z]+)\b/gi,
    fix: (m) => `${m[1]}${m[2] ?? ''} ${m[3]}ing`,
    why: `"${'enjoy, avoid, suggest, consider, recommend'}" and similar verbs are followed by an -ing form, not "to".`,
    skills: G,
    priority: 3,
  },
  {
    id: 'ing-looking-forward',
    label: '"Looking forward to" + -ing',
    pattern: 'look forward to + base verb',
    category: 'infinitive-gerund',
    class: 'incorrect',
    test: /\blook(ing|ed)?\s+forward\s+to\s+(hear|meet|see|work|start|discuss|read|speak|talk|join)\b/gi,
    fix: (m) => `look${m[1] ?? ''} forward to ${m[2]}ing`,
    why: 'Here "to" is a preposition, so the verb takes -ing: "looking forward to hearing from you".',
    skills: [...G, 'professionalCommunication'],
    priority: 3,
  },
  {
    id: 'ing-want-that',
    label: '"Want someone to…"',
    pattern: 'want that + clause',
    category: 'word-order',
    class: 'incorrect',
    test: /\b(want|wanted|need|needed|would like)\s+that\s+(you|he|she|they|we|i)\b/gi,
    fix: (m) => `${m[1]} ${m[2]} to`,
    why: 'English uses "want you to do it", not "want that you do it".',
    skills: G,
    priority: 3,
  },

  /* ------------------------------------------------------------ common verbs */
  {
    id: 'verb-am-agree',
    label: '"I agree"',
    pattern: 'am/is agree',
    category: 'tense',
    class: 'incorrect',
    test: /\b(i\s*am|i'?m|he\s+is|she\s+is|we\s+are|they\s+are)\s+agree\b/gi,
    fix: (m) => {
      const s = m[1].toLowerCase()
      if (s.startsWith('i')) return 'I agree'
      if (s.startsWith('he')) return 'he agrees'
      if (s.startsWith('she')) return 'she agrees'
      return s.split(/\s+/)[0] + ' agree'
    },
    why: '"Agree" is a verb on its own — "I agree", not "I am agree".',
    skills: G,
    priority: 4,
  },
  {
    id: 'verb-stative-having',
    label: 'Stative verb in continuous',
    pattern: 'am having / am knowing',
    category: 'tense',
    class: 'incorrect',
    test: /\b(am|is|are|was|were)\s+(having|knowing|understanding|believing|needing|wanting|liking|owning|belonging)\b/gi,
    fix: (m) => {
      const stems: Record<string, string> = {
        having: 'have', knowing: 'know', understanding: 'understand',
        believing: 'believe', needing: 'need', wanting: 'want',
        liking: 'like', owning: 'own', belonging: 'belong',
      }
      const stem = stems[m[2].toLowerCase()] ?? m[2].replace(/ing$/, '')
      const aux = m[1].toLowerCase()
      if (aux === 'was' || aux === 'were') {
        const past: Record<string, string> = {
          have: 'had', know: 'knew', understand: 'understood', believe: 'believed',
          need: 'needed', want: 'wanted', like: 'liked', own: 'owned', belong: 'belonged',
        }
        return past[stem] ?? stem + 'ed'
      }
      if (aux === 'is') return stem === 'have' ? 'has' : stem + 's'
      return stem
    },
    why: 'State verbs like "have", "know" and "understand" are not normally used in the continuous form.',
    skills: G,
    priority: 3,
    guard: (m, text) => {
      // "having a meeting / having lunch" is an event, and perfectly fine.
      const after = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 22).toLowerCase()
      return !/^\s*(a |an |the )?(meeting|lunch|dinner|call|break|party|conversation|chat|discussion|trouble|difficulty|problem|issue)/.test(after)
    },
  },
  {
    id: 'verb-say-me',
    label: '"Tell me" vs "say to me"',
    pattern: 'say me',
    category: 'word-choice',
    class: 'incorrect',
    test: /\bsay\s+(me|him|her|us|them)\b/gi,
    fix: (m) => `tell ${m[1]}`,
    why: 'You "tell someone" but "say something to someone".',
    skills: G,
    priority: 3,
  },
  {
    id: 'verb-do-mistake',
    label: 'Make vs do',
    pattern: 'do a mistake',
    category: 'collocation',
    class: 'incorrect',
    test: /\b(do|did|does|doing)\s+(a\s+)?(mistake|mistakes|decision|decisions|progress|an\s+effort|effort|efforts|a\s+difference|difference)\b/gi,
    fix: (m) => {
      const base = m[1].toLowerCase()
      const made = base === 'did' ? 'made' : base === 'does' ? 'makes' : base === 'doing' ? 'making' : 'make'
      return `${made} ${m[2] ?? ''}${m[3]}`
    },
    why: 'English pairs these with "make": make a mistake, make a decision, make progress.',
    skills: [...G, 'activeVocabulary'],
    priority: 3,
  },
  {
    id: 'verb-make-homework',
    label: 'Make vs do',
    pattern: 'make homework',
    category: 'collocation',
    class: 'incorrect',
    test: /\b(make|makes|made|making)\s+(homework|research|the dishes|business|a favou?r|exercise)\b/gi,
    fix: (m) => {
      const base = m[1].toLowerCase()
      const done = base === 'made' ? 'did' : base === 'makes' ? 'does' : base === 'making' ? 'doing' : 'do'
      return `${done} ${m[2]}`
    },
    why: 'These pair with "do": do your homework, do research, do someone a favour.',
    skills: [...G, 'activeVocabulary'],
    priority: 3,
  },
  {
    id: 'verb-give-exam',
    label: '"Take an exam"',
    pattern: 'give an exam (as a student)',
    category: 'collocation',
    class: 'unnatural',
    test: /\b(give|gave|giving)\s+(an?\s+)?(exam|test|interview)\b/gi,
    fix: (m) => `take ${m[2] ?? 'an '}${m[3]}`,
    why: 'A candidate *takes* an exam or interview; only the examiner gives one.',
    skills: [...G, 'naturalness'],
    priority: 2,
  },
  {
    id: 'verb-open-light',
    label: '"Turn on"',
    pattern: 'open/close the light',
    category: 'collocation',
    class: 'incorrect',
    test: /\b(open|close)\s+the\s+(light|lights|tv|computer|ac|air conditioner)\b/gi,
    fix: (m) => `turn ${m[1].toLowerCase() === 'open' ? 'on' : 'off'} the ${m[2]}`,
    why: 'Devices are turned on and off, not opened and closed.',
    skills: [...G, 'naturalness'],
    priority: 2,
  },

  /* ------------------------------------------------------------ comparatives */
  {
    id: 'comp-double',
    label: 'Double comparative',
    pattern: 'more + -er',
    category: 'comparatives',
    class: 'incorrect',
    test: /\bmore\s+(better|worse|easier|harder|faster|slower|bigger|smaller|higher|lower|simpler|clearer)\b/gi,
    fix: (m) => m[1],
    why: 'A comparative is marked once — either "more X" or "X-er", never both.',
    skills: G,
    priority: 3,
  },
  {
    id: 'comp-double-superlative',
    label: 'Double superlative',
    pattern: 'most + -est',
    category: 'comparatives',
    class: 'incorrect',
    test: /\bmost\s+([a-z]+est)\b/gi,
    fix: (m) => m[1],
    why: 'A superlative is marked once — "the easiest", not "the most easiest".',
    skills: G,
    priority: 3,
  },
  {
    id: 'comp-than-then',
    label: '"Than" vs "then"',
    pattern: 'then instead of than',
    category: 'word-choice',
    class: 'incorrect',
    test: /\b(better|worse|more|less|faster|slower|bigger|smaller|higher|lower|rather)\s+then\b/gi,
    fix: (m) => `${m[1]} than`,
    why: '"Than" compares; "then" is about time.',
    skills: G,
    priority: 3,
  },
  {
    id: 'comp-same-like',
    label: '"The same as"',
    pattern: 'same like',
    category: 'word-choice',
    class: 'incorrect',
    test: /\bsame\s+like\b/gi,
    fix: 'same as',
    why: 'The fixed phrase is "the same as".',
    skills: G,
    priority: 2,
  },

  /* --------------------------------------------------------------- pronouns */
  {
    id: 'pron-myself-intro',
    label: 'Introducing yourself',
    pattern: 'myself + name',
    category: 'pronouns',
    class: 'incorrect',
    test: /\bmyself\s+([A-Z][a-z]+)\b/g,
    fix: (m) => `I'm ${m[1]}`,
    why: 'Introduce yourself with "I\'m…" or "My name is…".',
    skills: [...G, 'conversationalCommunication'],
    priority: 4,
  },
  {
    id: 'pron-its-possessive',
    label: '"Its" vs "it\'s"',
    pattern: 'it’s as a possessive',
    category: 'pronouns',
    class: 'incorrect',
    test: /\bit'?s\s+(own|purpose|value|design|scope|impact|size|name|role)\b/gi,
    fix: (m) => `its ${m[1]}`,
    why: '"It\'s" = "it is". The possessive is "its", with no apostrophe.',
    skills: G,
    priority: 3,
  },

  /* ------------------------------------------------------------- redundancy */
  {
    id: 'red-return-back',
    label: 'Redundant particle',
    pattern: 'return/revert back',
    category: 'redundancy',
    class: 'incorrect',
    test: /\b(return|returned|revert|reverted|repeat|repeated|reply)\s+back\b/gi,
    fix: (m) => m[1],
    why: '"Return" and "revert" already mean "back", so "back" is redundant.',
    skills: [...C],
    priority: 2,
  },
  {
    id: 'red-reason-because',
    label: '"The reason is that"',
    pattern: 'the reason why is because',
    category: 'redundancy',
    class: 'unnatural',
    test: /\bthe reason (why )?(is|was) because\b/gi,
    fix: (m) => `the reason ${m[2]} that`,
    why: '"Reason" and "because" say the same thing. Use "the reason is that…".',
    skills: C,
    priority: 2,
  },
  {
    id: 'red-repeat-again',
    label: 'Redundant phrase',
    pattern: 'redundant pairing',
    category: 'redundancy',
    class: 'optional',
    test: /\b(each and every|basic fundamentals?|past history|final outcome|advance planning|close proximity|absolutely essential|completely finished|end result|free gift|new innovation|unexpected surprise|added bonus|first and foremost)\b/gi,
    fix: (m) => {
      const map: Record<string, string> = {
        'each and every': 'every', 'basic fundamentals': 'fundamentals',
        'basic fundamental': 'fundamental', 'past history': 'history',
        'final outcome': 'outcome', 'advance planning': 'planning',
        'close proximity': 'proximity', 'absolutely essential': 'essential',
        'completely finished': 'finished', 'end result': 'result',
        'free gift': 'gift', 'new innovation': 'innovation',
        'unexpected surprise': 'surprise', 'added bonus': 'bonus',
        'first and foremost': 'first',
      }
      return map[m[1].toLowerCase()] ?? m[1]
    },
    why: 'Both halves carry the same meaning. One is enough.',
    skills: C,
    priority: 1,
  },
  {
    id: 'red-in-my-personal',
    label: 'Wordy opener',
    pattern: 'in my personal opinion',
    category: 'concision',
    class: 'optional',
    test: /\bin my (personal )?(humble )?opinion,?\s*/gi,
    fix: 'I think ',
    why: 'An opinion is already yours. "I think" is shorter and lands harder.',
    skills: C,
    priority: 1,
  },
  {
    id: 'red-according-to-me',
    label: '"In my view"',
    pattern: 'according to me',
    category: 'register',
    class: 'unnatural',
    test: /\baccording to (me|myself)\b/gi,
    fix: 'in my view',
    why: '"According to" is for other sources. For yourself, say "in my view".',
    skills: [...NP],
    priority: 3,
  },

  /* -------------------------------------------------------------- word order */
  {
    id: 'wo-question-embedded',
    label: 'Embedded question word order',
    pattern: 'embedded question with inversion',
    category: 'word-order',
    class: 'incorrect',
    test: /\b(know|tell me|wonder|ask|explain|sure|understand)\s+(what|where|when|why|how|who)\s+(is|are|was|were|do|does|did|can|will)\s+(it|they|he|she|you|i|we|this|that)\b/gi,
    fix: (m) => `${m[1]} ${m[2]} ${m[4]} ${m[3]}`,
    why: 'Inside a larger sentence, the question goes back to normal order: "I know what it is", not "what is it".',
    skills: G,
    priority: 3,
  },
  {
    id: 'wo-adverb-split',
    label: 'Adverb placement',
    pattern: 'adverb between verb and object',
    category: 'word-order',
    class: 'unnatural',
    test: /\b(speak|write|read|understand|explain|do|use)\s+(always|never|usually|often|sometimes|already)\s+/gi,
    fix: (m) => `${m[2]} ${m[1]} `,
    why: 'Frequency adverbs go before the main verb: "I always check", not "I check always".',
    skills: [...G, 'naturalness'],
    priority: 2,
  },

  /* ---------------------------------------------------------------- register */
  {
    id: 'reg-do-the-needful-object',
    label: 'Dated business phrasing',
    pattern: 'do the needful',
    category: 'register',
    class: 'unnatural',
    // When an object follows ("…regarding the deployment"), the replacement has
    // to absorb the preposition or the sentence comes out broken.
    test: /\b(kindly\s+)?do the needful\s+(?:regarding|with|for|on|about)\b/gi,
    fix: 'take care of',
    why: 'This reads as dated in most international workplaces. "Could you take care of the deployment?" is clearer and warmer.',
    skills: NP,
    priority: 4,
  },
  {
    id: 'reg-do-the-needful',
    label: 'Dated business phrasing',
    pattern: 'do the needful',
    category: 'register',
    class: 'unnatural',
    test: /\b(kindly\s+)?do the needful\b/gi,
    fix: 'take care of this',
    why: 'This reads as dated in most international workplaces. "Could you take care of this?" is clearer.',
    skills: NP,
    priority: 3,
  },
  {
    id: 'reg-revert',
    label: '"Revert" means undo',
    pattern: 'revert meaning reply',
    category: 'word-choice',
    class: 'unnatural',
    test: /\b(please\s+)?revert\s+(?:back\s+)?(?:to me|at the earliest|soon|asap)\b/gi,
    fix: 'get back to me',
    why: 'To most readers "revert" means "undo a change". For a reply, use "get back to me".',
    skills: NP,
    priority: 3,
  },
  {
    id: 'reg-doubt',
    label: '"Question" vs "doubt"',
    pattern: 'doubt meaning question',
    category: 'word-choice',
    class: 'unnatural',
    test: /\b(a|an|one|some|any|my|the|another)\s+(small\s+|quick\s+|little\s+)?doubts?\b/gi,
    fix: (m) => {
      const det = m[1].toLowerCase()
      const plural = det === 'some' || det === 'any'
      const article = det === 'an' ? 'a' : m[1]
      return `${article} ${m[2] ?? ''}question${plural ? 's' : ''}`
    },
    why: '"Doubt" means you don\'t believe something. For something you want explained, say "question".',
    skills: NP,
    priority: 3,
  },
  {
    id: 'reg-prepone',
    label: 'Regional term',
    pattern: 'prepone',
    category: 'word-choice',
    class: 'unnatural',
    test: /\bprepone[ds]?\b/gi,
    fix: 'bring forward',
    why: 'Outside South Asia this isn\'t widely understood. "Bring the meeting forward" works everywhere.',
    skills: NP,
    priority: 2,
  },
  {
    id: 'reg-gonna',
    label: 'Casual contraction in formal writing',
    pattern: 'gonna/wanna in professional context',
    category: 'register',
    class: 'unnatural',
    test: /\b(gonna|wanna|gotta|kinda|sorta|dunno)\b/gi,
    fix: (m) => ({ gonna: 'going to', wanna: 'want to', gotta: 'have to', kinda: 'a little', sorta: 'somewhat', dunno: "don't know" } as Record<string, string>)[m[1].toLowerCase()] ?? m[1],
    why: 'Fine in speech, distracting in professional writing.',
    skills: [...NP, 'registerAndTone'],
    priority: 2,
  },
  {
    id: 'reg-please-find-attached',
    label: 'Stiff email formula',
    pattern: 'please find attached herewith',
    category: 'register',
    class: 'unnatural',
    test: /\bplease find (attached\s+)?(herewith|here with)\b/gi,
    fix: "I've attached",
    why: '"I\'ve attached the report" sounds like a person; the formula sounds like a form letter.',
    skills: NP,
    priority: 2,
  },

  /* ----------------------------------------------------------- misc accuracy */
  {
    id: 'misc-nowadays',
    label: '"Nowadays" takes no preposition',
    pattern: 'in nowadays',
    category: 'prepositions',
    class: 'incorrect',
    test: /\bin\s+nowadays\b/gi,
    fix: 'nowadays',
    why: '"Nowadays" is already an adverb — no "in".',
    skills: G,
    priority: 2,
  },
  {
    id: 'misc-advice-advise',
    label: '"Advice" vs "advise"',
    pattern: 'advice/advise confusion',
    category: 'word-choice',
    class: 'incorrect',
    test: /\b(please|kindly|can you|could you|to)\s+advice\b/gi,
    fix: (m) => `${m[1]} advise`,
    why: '"Advice" is the noun; "advise" is the verb.',
    skills: G,
    priority: 3,
  },
  {
    id: 'misc-loose-lose',
    label: '"Lose" vs "loose"',
    pattern: 'loose/lose confusion',
    category: 'word-choice',
    class: 'incorrect',
    test: /\bloose\s+(the|my|our|their|his|her|a|this|that|it)\b/gi,
    fix: (m) => `lose ${m[1]}`,
    why: '"Lose" is the verb; "loose" means not tight.',
    skills: G,
    priority: 3,
  },
  {
    id: 'misc-affect-effect',
    label: '"Affect" vs "effect"',
    pattern: 'affect/effect confusion',
    category: 'word-choice',
    class: 'incorrect',
    test: /\b(will|would|can|could|may|might|to)\s+effect\s+(the|our|my|their|its|this)\b/gi,
    fix: (m) => `${m[1]} affect ${m[2]}`,
    why: '"Affect" is the verb, "effect" the noun.',
    skills: G,
    priority: 2,
  },
  {
    id: 'misc-used-to',
    label: '"Used to"',
    pattern: 'use to',
    category: 'tense',
    class: 'incorrect',
    test: /\b(i|we|they|he|she|you)\s+use\s+to\s+([a-z]+)\b/gi,
    fix: (m) => `${m[1]} used to ${m[2]}`,
    why: 'For a past habit the fixed form is "used to".',
    skills: G,
    priority: 3,
  },
  {
    id: 'misc-fragment-because',
    label: 'Sentence fragment',
    pattern: 'fragment starting with because',
    category: 'fragments',
    class: 'unnatural',
    test: /(?:^|\.\s+)(Because\s+[^.!?]{0,60}\.)/g,
    fix: (m) => m[1],
    why: 'A "because" clause needs a main clause with it. In writing, join it to the sentence before.',
    skills: [...G, 'writing'],
    priority: 2,
    guard: (m) => m[1].split(/\s+/).length < 12,
  },
  {
    id: 'misc-comma-splice',
    label: 'Comma splice',
    pattern: 'two sentences joined by a comma',
    category: 'punctuation',
    class: 'incorrect',
    test: /\b([a-z]{3,}),\s+(i|we|they|he|she|it|you)\s+(am|is|are|was|were|will|can|have|has|had|do|does|did|think|know|need|want|found|felt)\b/g,
    fix: (m) => `${m[1]}; ${m[2]} ${m[3]}`,
    why: 'Two complete sentences need a full stop, a semicolon, or a joining word — a comma alone won\'t hold them.',
    skills: [...G, 'writing'],
    priority: 2,
  },
]

/** Weak words → precision alternatives. Not a ban list; a nudge list. */
export interface WeakWordEntry {
  word: string
  alternatives: string[]
  note: string
}

export const WEAK_WORDS: WeakWordEntry[] = [
  { word: 'very', alternatives: ['remarkably', 'especially', 'considerably', 'genuinely'], note: '"Very" borrows force from the next word. A stronger single word usually lands harder.' },
  { word: 'really', alternatives: ['genuinely', 'particularly', 'markedly'], note: 'In writing, "really" adds emphasis but not information.' },
  { word: 'good', alternatives: ['solid', 'effective', 'promising', 'well-judged', 'strong'], note: '"Good" is the most overloaded adjective in English. Name what is good about it.' },
  { word: 'bad', alternatives: ['flawed', 'unreliable', 'poor', 'counterproductive'], note: 'Say what kind of bad — slow, risky, unclear, unpopular?' },
  { word: 'thing', alternatives: ['aspect', 'factor', 'issue', 'element', 'point'], note: '"Thing" makes the listener do the work of guessing what you mean.' },
  { word: 'things', alternatives: ['factors', 'details', 'issues', 'considerations'], note: 'Naming the category is almost always clearer.' },
  { word: 'stuff', alternatives: ['material', 'details', 'work', 'content'], note: 'Fine in casual speech; vague in professional contexts.' },
  { word: 'nice', alternatives: ['thoughtful', 'elegant', 'well-designed', 'considerate'], note: '"Nice" is warm but empty. What made it nice?' },
  { word: 'big', alternatives: ['substantial', 'significant', 'major', 'considerable'], note: 'Big in what dimension — scale, importance, cost?' },
  { word: 'small', alternatives: ['minor', 'marginal', 'modest', 'slight'], note: 'A more precise word tells the listener how much it matters.' },
  { word: 'a lot', alternatives: ['considerably', 'substantially', 'a great deal'], note: 'In professional writing, a quantity or a stronger adverb is sharper.' },
  { word: 'maybe', alternatives: ['possibly', 'it may be that', 'one option is'], note: '"Maybe" can make a good idea sound uncommitted.' },
  { word: 'actually', alternatives: [], note: 'Often removable. Read the sentence without it and see if anything is lost.' },
  { word: 'basically', alternatives: ['in short', 'essentially'], note: 'Usually a filler in speech. "In short" does the job when you actually need it.' },
  { word: 'literally', alternatives: [], note: 'Keep it for when something is literally true; otherwise it dilutes.' },
  { word: 'get', alternatives: ['receive', 'obtain', 'reach', 'become', 'understand'], note: '"Get" covers a dozen meanings. A specific verb reads as more precise.' },
  { word: 'important', alternatives: ['critical', 'significant', 'essential', 'meaningful', 'consequential'], note: 'Rank the importance: essential, useful, or merely worth noting?' },
  { word: 'difficult', alternatives: ['demanding', 'complex', 'delicate', 'awkward'], note: 'Difficult how — technically, politically, emotionally?' },
  { word: 'problem', alternatives: ['issue', 'constraint', 'obstacle', 'risk', 'bottleneck'], note: 'A precise noun tells the listener what kind of help you need.' },
  { word: 'good at', alternatives: ['strong at', 'skilled in', 'experienced with'], note: 'In an interview, a more specific claim is more credible.' },
]

/** Vague, high-frequency intensifier pairings we can upgrade in one move. */
export const INTENSIFIER_UPGRADES: Record<string, string> = {
  'very important': 'critical',
  'very good': 'excellent',
  'very bad': 'poor',
  'very big': 'substantial',
  'very small': 'minimal',
  'very difficult': 'demanding',
  'very tired': 'exhausted',
  'very happy': 'delighted',
  'very interesting': 'compelling',
  'very hard': 'demanding',
  'very fast': 'rapid',
  'very slow': 'sluggish',
  'very clear': 'unambiguous',
  'very useful': 'invaluable',
  'very surprised': 'astonished',
  'very angry': 'furious',
  'very sure': 'confident',
  'very often': 'frequently',
  'really good': 'excellent',
  'really bad': 'poor',
  'really important': 'crucial',
}
