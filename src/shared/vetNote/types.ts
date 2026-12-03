/* VENDORED. Change it in core first and re-copy; scripts/check-vetrecord-vendored.mjs enforces it.
   core f4357da2 packages/vet-note/src/types.ts */
export type HeadingSetId = 'six' | 'soap';

export type Gap = {
  /** Offset in the raw input where the removed text started. */
  at: number;
  removed: string;
  reason: 'trailing_space' | 'indent' | 'blank_line' | 'crlf' | 'nfc';
};

export type Canonical = {
  text: string;
  gaps: Gap[];
  /** map[i] is the offset in the raw input of canonical character i (UTF-16 unit). */
  map: number[];
};

export type ProblemStatus = 'active' | 'monitoring' | 'resolved' | 'under-investigation';

/**
 * `addedAt` (HH:MM) marks an item added later to an unsigned entry; stored text shows it as an inner
 * `+ HH:MM` line before the first item of each timed run. Every item kind can carry it, so a status,
 * graduation or `#new` typed at 12:00 never reads as the entry's own time.
 */
export type Item =
  | { type: 'problem'; n: number; title: string; addedAt?: string }
  | { type: 'problem_graduate'; n: number; title: string; addedAt?: string }
  | { type: 'problem_status'; n: number; status: ProblemStatus; addedAt?: string }
  | { type: 'heading'; name: string; addedAt?: string }
  | { type: 'line'; text: string; addedAt?: string };

export type Entry = { date: string; time: string; author: string; items: Item[] };

export type Note = { headingSet: HeadingSetId; preamble: Item[]; entries: Entry[] };

/** One placed item's source: `src` is [start, end) offsets into the raw input. A `renumber` segment marks `#new` becoming `#<n>`. */
export type Segment = { kind: 'copy' | 'heading' | 'problem' | 'renumber'; src: [number, number]; via: 'typed' | 'sticky' | 'moved_by_vet' };

export type ProblemRef = { n: number; title: string; status: ProblemStatus };

export type PlaceContext = {
  set: HeadingSetId;
  problems: ProblemRef[];
  /** Optional floor for `#new` numbers: a server that holds problems the list hides (archived, Rule Out) passes max over all of them plus 1. */
  nextNumber?: number;
  author: string;
  date: string;
  time: string;
  mode: { kind: 'new' } | { kind: 'add'; entry: Entry; entrySigned: boolean; entryAuthor: string };
};

export type PlaceResult =
  /** `added` is the items this input placed: in add mode the last `trace.length` items of `entry`, in new mode all of them. */
  | { ok: true; entry: Entry; added: Item[]; newProblems: { n: number; title: string }[]; trace: Segment[]; gaps: Gap[] }
  /**
   * `unknown_heading` (with `line`): a bare heading line the active set does not have: a line that
   * starts with a word and ends in a colon with nothing after it (`DISCHARGE:`, `Follow-up:`, `D/C:`, `Day 2:`).
   * `empty_heading` (with `line`): a heading of the set with no words before the next heading, problem block or the end.
   * `entry_from_another_day`: an add whose `ctx.date` is not the entry's date; start a new entry.
   */
  | { ok: false; reason: 'empty' | 'needs_heading' | 'unknown_problem' | 'not_your_entry' | 'entry_signed' | 'bad_problem_title' | 'unknown_heading' | 'empty_heading' | 'entry_from_another_day'; line?: number; lines?: string[] }
  /**
   * `#<n> <text>` where `<text>` is not problem n's title (trimmed, any case). `title` is the title
   * on the list. Notes for the problem go on the lines after a bare `#<n>`.
   */
  | { ok: false; reason: 'problem_title_mismatch'; line: number; n: number; title: string }
  /** ctx.date must be a real YYYY-MM-DD date, ctx.time HH:MM, ctx.author non-empty with no line break and no leading or trailing space. */
  | { ok: false; reason: 'bad_context'; field: 'date' | 'time' | 'author' };
