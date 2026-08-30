/**
 * Thought-structuring frameworks.
 *
 * Many communication problems are not language problems. Someone with perfect
 * grammar still loses a room if they start in the middle. These give the learner
 * a shape to hang an answer on before they open their mouth.
 */
export interface Framework {
  id: string
  name: string
  steps: { label: string; hint: string }[]
  bestFor: string
  example: { prompt: string; answer: string[] }
}

export const FRAMEWORKS: Framework[] = [
  {
    id: 'cre',
    name: 'Claim → Reason → Example',
    steps: [
      { label: 'Claim', hint: 'State your position in one sentence. No preamble.' },
      { label: 'Reason', hint: 'Why is it true? One reason, not four.' },
      { label: 'Example', hint: 'A concrete case that makes the reason real.' },
    ],
    bestFor: 'Opinions, recommendations, and answering "what do you think?"',
    example: {
      prompt: 'Should the team adopt code review for every change?',
      answer: [
        'I think every change should go through review.',
        'The reason is that most of our production incidents last year came from single-author changes.',
        'The payments bug in March is the clearest example — one reviewer would have caught the missing null check.',
      ],
    },
  },
  {
    id: 'pcs',
    name: 'Problem → Cause → Consequence → Solution',
    steps: [
      { label: 'Problem', hint: 'What is actually wrong, stated plainly.' },
      { label: 'Cause', hint: 'The underlying cause, not the symptom.' },
      { label: 'Consequence', hint: 'What it costs if nothing changes.' },
      { label: 'Solution', hint: 'What you propose, and what you need.' },
    ],
    bestFor: 'Raising an issue with a manager, incident reviews, escalation.',
    example: {
      prompt: 'Explain why the release keeps slipping.',
      answer: [
        'The release has slipped three times this quarter.',
        'The underlying cause is that we start testing after the code freeze rather than alongside it.',
        'Each slip costs us about a week and pushes the next release into the holiday period.',
        'I propose we move testing into the sprint and add one QA reviewer per feature.',
      ],
    },
  },
  {
    id: 'oir',
    name: 'Observation → Interpretation → Recommendation',
    steps: [
      { label: 'Observation', hint: 'What you saw. Facts only, no judgement.' },
      { label: 'Interpretation', hint: 'What you think it means — flagged as your reading.' },
      { label: 'Recommendation', hint: 'What should happen next.' },
    ],
    bestFor: 'Giving feedback, presenting analysis, design critique.',
    example: {
      prompt: 'Give feedback on a colleague\'s presentation.',
      answer: [
        'In the first five minutes you covered eleven slides of background.',
        'My reading is that the audience lost the thread before you reached the proposal.',
        'I would open with the recommendation and keep the background as backup slides.',
      ],
    },
  },
  {
    id: 'car',
    name: 'Context → Action → Result',
    steps: [
      { label: 'Context', hint: 'The situation and the stakes, briefly.' },
      { label: 'Action', hint: 'What *you* specifically did. Say "I", not "we".' },
      { label: 'Result', hint: 'What changed, with a number if you have one.' },
    ],
    bestFor: 'Interviews, status updates, performance reviews.',
    example: {
      prompt: 'Tell me about a problem you solved.',
      answer: [
        'Our checkout was timing out for about 4% of users during peak hours.',
        'I traced it to an unindexed query, added the index, and moved the report generation to a background job.',
        'Timeouts dropped to under 0.2% and the page got about 400ms faster for everyone.',
      ],
    },
  },
  {
    id: 'oecc',
    name: 'Opinion → Evidence → Counterpoint → Conclusion',
    steps: [
      { label: 'Opinion', hint: 'Your position, committed to.' },
      { label: 'Evidence', hint: 'The strongest support you have.' },
      { label: 'Counterpoint', hint: 'The best argument against you — raise it yourself.' },
      { label: 'Conclusion', hint: 'Why you still hold the position.' },
    ],
    bestFor: 'Debates, defending a recommendation, senior disagreement.',
    example: {
      prompt: 'Should we rewrite the legacy service?',
      answer: [
        'I do not think we should rewrite it this year.',
        'The service handles 90% of our traffic with two incidents in eighteen months.',
        'Granted, onboarding new engineers to it takes about three weeks longer than it should.',
        'But that is a documentation cost, not an architecture cost, and it is far cheaper to fix.',
      ],
    },
  },
]

export const FRAMEWORK_BY_ID: Record<string, Framework> = Object.fromEntries(
  FRAMEWORKS.map((f) => [f.id, f]),
)
