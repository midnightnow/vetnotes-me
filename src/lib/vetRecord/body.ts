/* VENDORED. Change it in core first and re-copy; scripts/check-vetrecord-vendored.mjs enforces it.
   core e55a3d939e73ad3f74c595527c712d3554f2b241 packages/functions/src/lib/vetRecord/body.ts */
/**
 * A note body (1.1.0) is the note text word for word, in the vet-note grammar.
 * It is accepted only when it is already canonical: the renderNote fixed point
 * (R2) with at least one entry and no preamble (R10). A body an editor re-saved
 * (trailing newline, CRLF, NFD, an extra blank line) is refused, never
 * re-canonicalised, so the bytes that were hashed are the bytes shown.
 *
 * Pure: no Node imports, so the extension and VetNotes can use the same code.
 * checkBody never throws.
 */
import { parseNote, renderNote } from '../../shared/vetNote/note';
import type { HeadingSetId, Note } from '../../shared/vetNote/types';
import type { NoteSection } from './types';

/** In check order: checkBody reports the first fault in this list that applies. */
export type BodyFault =
  | 'not_text'
  | 'unknown_set'
  | 'too_long'
  | 'not_nfc'
  | 'has_cr'
  | 'lone_surrogate'
  | 'does_not_parse'
  | 'has_preamble'
  | 'no_entry'
  | 'not_canonical';

export type BodyCheck = { ok: true; note: Note } | { ok: false; fault: BodyFault; line?: number };

/** Longest body, in UTF-16 code units. */
export const BODY_MAX_UNITS = 1_000_000;

const HEADING_SETS: readonly string[] = ['six', 'soap'];
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

export function checkBody(body: unknown, set: unknown): BodyCheck {
  if (typeof body !== 'string') return { ok: false, fault: 'not_text' };
  if (typeof set !== 'string' || !HEADING_SETS.includes(set)) return { ok: false, fault: 'unknown_set' };
  if (body.length > BODY_MAX_UNITS) return { ok: false, fault: 'too_long' };
  if (body.normalize('NFC') !== body) return { ok: false, fault: 'not_nfc' };
  if (body.includes('\r')) return { ok: false, fault: 'has_cr' };
  if (LONE_SURROGATE.test(body)) return { ok: false, fault: 'lone_surrogate' };

  let parsed: ReturnType<typeof parseNote>;
  try {
    parsed = parseNote(body, set as HeadingSetId);
  } catch {
    return { ok: false, fault: 'does_not_parse' };
  }
  if ('errors' in parsed) {
    const first = parsed.errors[0];
    return first ? { ok: false, fault: 'does_not_parse', line: first.line } : { ok: false, fault: 'does_not_parse' };
  }
  const { note } = parsed;
  if (note.preamble.length > 0) return { ok: false, fault: 'has_preamble' };
  if (note.entries.length === 0) return { ok: false, fault: 'no_entry' };

  let rendered: string;
  try {
    rendered = renderNote(note);
  } catch {
    return { ok: false, fault: 'not_canonical' };
  }
  if (rendered !== body) return { ok: false, fault: 'not_canonical' };
  return { ok: true, note };
}

/** In 1.1.0 a note with a body carries exactly this as its sections (R5). */
export function sectionsFromBody(body: string): NoteSection[] {
  return [{ heading: null, text: body }];
}
