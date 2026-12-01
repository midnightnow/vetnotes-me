/* VENDORED. Change it in core first and re-copy; scripts/check-vetrecord-vendored.mjs enforces it.
   core 2f091680de56f5fba33912608cf2287c1fcac915 packages/vet-note/src/grammar.ts */
import type { HeadingSetId, ProblemStatus } from './types';

export const HEADING_SETS: Record<HeadingSetId, readonly string[]> = {
  six: ['HISTORY', 'EXAM', 'DIAGNOSTICS', 'ASSESSMENT', 'TREATMENT', 'PLAN'],
  soap: ['SUBJECTIVE', 'OBJECTIVE', 'ASSESSMENT', 'PLAN'],
};

/**
 * Typed heading names (ruling F1). Keys are lower case; matching is case-insensitive.
 * `pe`, `diag` and `dx` are not aliases (PE is also pleural effusion, Dx a diagnosis), and there are
 * no single letters.
 */
export const INPUT_ALIASES: Record<string, string> = {
  history: 'HISTORY',
  hx: 'HISTORY',
  exam: 'EXAM',
  'physical exam': 'EXAM',
  diagnostics: 'DIAGNOSTICS',
  assessment: 'ASSESSMENT',
  treatment: 'TREATMENT',
  tx: 'TREATMENT',
  plan: 'PLAN',
  subjective: 'SUBJECTIVE',
  objective: 'OBJECTIVE',
};

export type LineKind =
  | { kind: 'stamp'; date: string; time: string; author: string }
  | { kind: 'inner_time'; time: string }
  | { kind: 'heading'; name: string; rest: string; headingChars: number }
  | { kind: 'problem'; n: number; title: string }
  | { kind: 'problem_new'; title: string }
  | { kind: 'problem_graduate'; n: number; title: string }
  | { kind: 'problem_status'; n: number; status: ProblemStatus }
  /** Input only (ruling F4): a whole line shaped like a heading (see BARE_HEADING_SHAPE) that the active set does not have. */
  | { kind: 'unknown_heading'; text: string }
  | { kind: 'body'; text: string };

const body = (text: string): LineKind => ({ kind: 'body', text });

const aliasPattern = Object.keys(INPUT_ALIASES)
  .sort((a, b) => b.length - a.length)
  .map((a) => a.replace(/ /g, '\\s+'))
  .join('|');
// Ruling F1: a heading is `<alias>:` only (optional spaces before the colon). The dash form
// (`Tx - x`) and the spoken word `colon` are body text here; `proposeSpokenHeadings` offers the
// spoken form to the vet as a visible edit instead.
const INPUT_HEADING = new RegExp(`^(${aliasPattern})\\s*:\\s*`, 'i');
// Ruling F4, widened after the second review: a whole line that starts with a word and ends in a
// colon with nothing after it. The first word is letters and the joiners vets use in headings
// (- / & . ( ) and an apostrophe); later words may also hold digits (`Follow-up:`, `D/C:`, `O/E:`,
// `Day 2:`, `Discharge instructions (owner):`). Any other mark (comma, semicolon, #, +, an inner
// colon), a leading digit or a digit in the first word (`10:`, `T4:`) leaves the line as body.
const BARE_HEADING_SHAPE = /^\p{L}[\p{L}\-/&.()'\u2019]*(?: [\p{L}\d \-/&.()'\u2019]*)?:$/u;

const TIME = '(?:[01]\\d|2[0-3]):[0-5]\\d';
const STAMP = new RegExp(`^@ (\\d{4}-\\d{2}-\\d{2}) (${TIME}) (\\S.*)$`);
const INNER_TIME = new RegExp(`^\\+ (${TIME})$`);
const STATUSES = new Map<string, ProblemStatus>(Object.entries({
  active: 'active',
  monitoring: 'monitoring',
  resolved: 'resolved',
  'under investigation': 'under-investigation',
} as Record<string, ProblemStatus>));

/** A real calendar date written YYYY-MM-DD (month 01-12, day within that month, leap years counted). */
export function isStampDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const y = Number(m[1]!), mo = Number(m[2]!), d = Number(m[3]!);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]!;
  return d <= days;
}

/** HH:MM, 00:00 to 23:59. */
export function isClockTime(time: string): boolean {
  return new RegExp(`^${TIME}$`).test(time);
}

/** An author that reads back from a stamp line: non-empty, no line break, no leading or trailing whitespace. */
export function isStampAuthor(author: string): boolean {
  return author !== '' && !/[\n\r\u2028\u2029]/.test(author) && !/^\s|\s$/.test(author);
}

/** The first stamp field that could not be stored and read back, or null when all three are fine. */
export function badStampField(date: string, time: string, author: string): 'date' | 'time' | 'author' | null {
  if (!isStampDate(date)) return 'date';
  if (!isClockTime(time)) return 'time';
  if (!isStampAuthor(author)) return 'author';
  return null;
}

function classifyCommon(line: string): LineKind | null {
  const s = STAMP.exec(line);
  if (s && isStampDate(s[1]!)) return { kind: 'stamp', date: s[1]!, time: s[2]!, author: s[3]! };
  const t = INNER_TIME.exec(line);
  if (t) return { kind: 'inner_time', time: t[1]! };
  return null;
}

export function classifyInputLine(line: string, set: HeadingSetId): LineKind {
  const common = classifyCommon(line);
  if (common) return common;

  const h = INPUT_HEADING.exec(line);
  if (h) {
    const name = INPUT_ALIASES[h[1]!.toLowerCase().replace(/\s+/g, ' ')];
    if (name && HEADING_SETS[set].includes(name)) {
      return { kind: 'heading', name, rest: line.slice(h[0].length), headingChars: h[0].length };
    }
  }
  if (BARE_HEADING_SHAPE.test(line)) return { kind: 'unknown_heading', text: line };
  if (h) return body(line);

  const nw = /^#new\s+(\S.*)$/i.exec(line);
  if (nw) return { kind: 'problem_new', title: nw[1]! };

  const p = /^#([1-9]\d{0,5})(?:\s+(\S.*))?$/.exec(line);
  if (p) {
    const n = Number(p[1]!);
    const rest = p[2];
    if (rest === undefined) return { kind: 'problem', n, title: '' };
    const g = /^->\s*(\S.*)$/.exec(rest);
    if (g) return { kind: 'problem_graduate', n, title: g[1]! };
    if (/^->/.test(rest)) return body(line);
    const st = STATUSES.get(rest.toLowerCase().replace(/\s+/g, ' '));
    if (st) return { kind: 'problem_status', n, status: st };
    return { kind: 'problem', n, title: rest };
  }
  return body(line);
}

export function classifyStoredLine(line: string, set: HeadingSetId): LineKind {
  if (line.startsWith('\\')) return body(line.slice(1));
  const common = classifyCommon(line);
  if (common) return common;
  const h = /^([A-Z]+):$/.exec(line);
  if (h && HEADING_SETS[set].includes(h[1]!)) {
    return { kind: 'heading', name: h[1]!, rest: '', headingChars: line.length };
  }
  const p = /^#([1-9]\d{0,5})(?:\s+(\S.*))?$/.exec(line);
  if (p) return { kind: 'problem', n: Number(p[1]!), title: p[2] ?? '' };
  return body(line);
}

/**
 * Lines escaped whatever the heading set, so stored text reads the same under any set, and under
 * sets that grow later (`DISCHARGE:`, `PHYSICAL EXAM:`): every heading-shaped line, and every
 * stamp-shaped line even with an impossible date.
 */
const HEADING_SHAPE = /^[A-Z][A-Z ]*:$/;
const STAMP_SHAPE = /^@ \d{4}-\d{2}-\d{2} /;

export function escapeIfNeeded(text: string, set: HeadingSetId): string {
  if (text.startsWith('\\') || HEADING_SHAPE.test(text) || STAMP_SHAPE.test(text)) return '\\' + text;
  const k = classifyStoredLine(text, set);
  return k.kind === 'body' ? text : '\\' + text;
}
