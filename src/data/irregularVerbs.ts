/** past / past-participle → base form. Used to repair "didn't went" style errors. */
export const PAST_TO_BASE: Record<string, string> = {
  went: 'go', gone: 'go', came: 'come', saw: 'see', seen: 'see', did: 'do', done: 'do',
  had: 'have', made: 'make', said: 'say', took: 'take', taken: 'take', got: 'get',
  gotten: 'get', knew: 'know', known: 'know', thought: 'think', found: 'find',
  gave: 'give', given: 'give', told: 'tell', became: 'become', left: 'leave',
  felt: 'feel', put: 'put', brought: 'bring', began: 'begin', begun: 'begin',
  kept: 'keep', held: 'hold', wrote: 'write', written: 'write', stood: 'stand',
  heard: 'hear', let: 'let', meant: 'mean', met: 'meet', ran: 'run', paid: 'pay',
  sat: 'sit', spoke: 'speak', spoken: 'speak', lay: 'lie', led: 'lead', grew: 'grow',
  grown: 'grow', lost: 'lose', fell: 'fall', fallen: 'fall', sent: 'send',
  built: 'build', understood: 'understand', drew: 'draw', broke: 'break',
  broken: 'break', spent: 'spent', cut: 'cut', rose: 'rise', driven: 'drive',
  drove: 'drive', bought: 'buy', wore: 'wear', chose: 'choose', chosen: 'choose',
  ate: 'eat', eaten: 'eat', flew: 'fly', forgot: 'forget', forgotten: 'forget',
  won: 'win', wrote_: 'write', taught: 'teach', caught: 'catch', sold: 'sell',
  read: 'read', slept: 'sleep', threw: 'throw', woke: 'wake', hid: 'hide',
  dealt: 'deal', felt_: 'feel', swam: 'swim', sang: 'sing', drank: 'drink',
}

export function toBase(word: string): string {
  const w = word.toLowerCase()
  if (PAST_TO_BASE[w]) return PAST_TO_BASE[w]
  if (/ied$/.test(w)) return w.slice(0, -3) + 'y'
  if (/([^aeiou])\1ed$/.test(w)) return w.slice(0, -3)
  if (/ed$/.test(w)) return /[^aeiou]e$/.test(w.slice(0, -1)) ? w.slice(0, -1) : w.slice(0, -2)
  return w
}
