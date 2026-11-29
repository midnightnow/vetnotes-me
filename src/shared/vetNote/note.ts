/* VENDORED. Change it in core first and re-copy; scripts/check-vetrecord-vendored.mjs enforces it.
   core e55a3d939e73ad3f74c595527c712d3554f2b241 packages/vet-note/src/note.ts */
import { badStampField, classifyStoredLine, escapeIfNeeded, isClockTime } from './grammar';
import type { Entry, HeadingSetId, Item, Note, ProblemStatus } from './types';

const STATUS_TEXT: Record<ProblemStatus, string> = {
  active: 'active',
  monitoring: 'monitoring',
  resolved: 'resolved',
  'under-investigation': 'under investigation',
};
const STATUS_BY_TEXT = new Map<string, ProblemStatus>(
  (Object.entries(STATUS_TEXT) as [ProblemStatus, string][]).map(([k, v]) => [v, k]),
);

/**
 * True when a plain problem title would read back from stored text as a status or graduation
 * line (`#<n> resolved`, `#<n> -> x`). Such a title cannot be stored as a `problem` item.
 * Shared by the render guard and the placer so the two cannot drift apart.
 */
export function problemTitleReadsAsOperation(title: string): boolean {
  return STATUS_BY_TEXT.has(title) || title.startsWith('->');
}

function renderItems(items: Item[], set: HeadingSetId, out: string[], inEntry: boolean): void {
  let prevAddedAt: string | undefined;
  for (const it of items) {
    // Every item kind can be timed: a `+ HH:MM` line goes before the first item of each timed run.
    if (it.addedAt !== undefined && !inEntry) {
      throw new Error('an item before the first entry cannot carry an added-at time');
    }
    if (it.addedAt === undefined && prevAddedAt !== undefined) {
      throw new Error('an untimed item cannot follow a timed item in the same entry (untimed items come first)');
    }
    if (it.addedAt !== undefined && !isClockTime(it.addedAt)) {
      throw new Error(`added-at time "${it.addedAt}" cannot be stored: it must be HH:MM`);
    }
    if (it.addedAt !== undefined && it.addedAt !== prevAddedAt) out.push(`+ ${it.addedAt}`);
    prevAddedAt = it.addedAt;
    switch (it.type) {
      case 'heading':
        out.push(`${it.name}:`);
        break;
      case 'problem':
        if (problemTitleReadsAsOperation(it.title)) {
          throw new Error(`problem #${it.n} title "${it.title}" cannot be stored: it reads back as a status or graduation line`);
        }
        out.push(it.title === '' ? `#${it.n}` : `#${it.n} ${it.title}`);
        break;
      case 'problem_graduate':
        out.push(`#${it.n} -> ${it.title}`);
        break;
      case 'problem_status':
        out.push(`#${it.n} ${STATUS_TEXT[it.status]}`);
        break;
      case 'line':
        out.push(escapeIfNeeded(it.text, set));
        break;
    }
  }
}

export function renderNote(note: Note): string {
  const out: string[] = [];
  renderItems(note.preamble, note.headingSet, out, false);
  for (const e of note.entries) {
    const bad = badStampField(e.date, e.time, e.author);
    if (bad !== null) {
      throw new Error(`entry stamp ${bad} ${JSON.stringify(e[bad])} cannot be stored: it would not read back as a stamp line`);
    }
    if (out.length > 0) out.push('');
    out.push(`@ ${e.date} ${e.time} ${e.author}`);
    renderItems(e.items, note.headingSet, out, true);
  }
  return out.join('\n');
}

type ParseError = { line: number; reason: string };

export function parseNote(text: string, set: HeadingSetId): { note: Note } | { errors: ParseError[] } {
  const errors: ParseError[] = [];
  const note: Note = { headingSet: set, preamble: [], entries: [] };
  if (text === '') return { note };

  const lines = text.split('\n');
  let current: Entry | null = null;
  let items: Item[] = note.preamble;
  let started = false; // a heading or problem has been seen in the current block
  let addedAt: string | undefined;
  let pendingTime: number | undefined; // line number of a `+ HH:MM` not yet followed by an item
  const flushPending = (): void => {
    if (pendingTime !== undefined) errors.push({ line: pendingTime, reason: 'inner time with no line after it' });
    pendingTime = undefined;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const lineNo = i + 1;
    if (raw === '') {
      const nextIsStamp = i > 0 && lines[i - 1] !== '' && i + 1 < lines.length && classifyStoredLine(lines[i + 1]!, set).kind === 'stamp';
      if (!nextIsStamp) {
        errors.push({ line: lineNo, reason: current ? 'blank line inside an entry' : 'unexpected blank line' });
      }
      continue;
    }
    const k = classifyStoredLine(raw, set);
    if (k.kind === 'stamp') flushPending();
    else if (k.kind === 'heading' || k.kind === 'problem') pendingTime = undefined;
    const timed = addedAt !== undefined ? { addedAt } : {};
    switch (k.kind) {
      case 'stamp':
        if (i > 0 && lines[i - 1] !== '') {
          errors.push({ line: lineNo, reason: 'entry must follow a blank line' });
        }
        current = { date: k.date, time: k.time, author: k.author, items: [] };
        note.entries.push(current);
        items = current.items;
        started = false;
        addedAt = undefined;
        break;
      case 'inner_time':
        if (!current) errors.push({ line: lineNo, reason: 'inner time outside an entry' });
        else if (pendingTime !== undefined || k.time === addedAt) {
          pendingTime = undefined;
          errors.push({ line: lineNo, reason: 'repeated inner time' });
        } else {
          addedAt = k.time;
          pendingTime = lineNo;
        }
        break;
      case 'heading':
        items.push({ type: 'heading', name: k.name, ...timed });
        started = true;
        break;
      case 'problem': {
        started = true;
        const g = /^->\s*(\S.*)$/.exec(k.title);
        const st = STATUS_BY_TEXT.get(k.title);
        if (g) items.push({ type: 'problem_graduate', n: k.n, title: g[1]!, ...timed });
        else if (st) items.push({ type: 'problem_status', n: k.n, status: st, ...timed });
        else items.push({ type: 'problem', n: k.n, title: k.title, ...timed });
        break;
      }
      case 'body':
        pendingTime = undefined;
        if (!started) {
          errors.push({ line: lineNo, reason: 'text before any heading or problem' });
        } else {
          items.push({ type: 'line', text: k.text, ...timed });
        }
        break;
      default:
        errors.push({ line: lineNo, reason: 'unexpected line' });
    }
  }
  flushPending();
  return errors.length > 0 ? { errors } : { note };
}
