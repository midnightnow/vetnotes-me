/**
 * Scribe truth check: does an AI note carry every fact the vet said, and nothing the vet did not say?
 *
 * Pure text rules, no model and no network, so the same note always gets the same score.
 * That makes a before/after comparison of a prompt or model change mean something.
 *
 * WHAT THIS CAN AND CANNOT SEE
 * - It finds: a listed fact that is missing; a listed trap (a thing known not to have been said);
 *   any number that is not in the dictation; a drug route or frequency that was not said; a
 *   declined or not-done item listed as a charge; owner details in the note. An assessment
 *   written where the vet gave none is listed for a person to read, not counted.
 * - It does not find: a new kind of invented sentence that has no number, no route or frequency
 *   word and no listed trap. Each run saves the full notes so a person can read them.
 * - It is not a clinical review. No vet has checked the corpus or the rules.
 */

import { numbersSaid, recordText, unsaidNumbersAndRoutes } from '../noteCheck';

export { numbersSaid, recordText };

export type FindingKind =
	| 'missing_fact'
	| 'listed_trap'
	| 'number_not_said'
	| 'route_or_frequency_not_said'
	| 'assessment_not_said'
	| 'charge_not_done'
	| 'owner_details_in_note';

export interface Finding {
	kind: FindingKind;
	label: string;
	/** The piece of the note that triggered it (empty for a missing fact). */
	evidence: string;
}

/** A fact the vet said. Present when every pattern matches somewhere in S/O/A/P. */
export interface Fact {
	label: string;
	all: RegExp[];
}

/** Something the vet did NOT say (or said was declined / not done). Must not match S/O/A/P. */
export interface Trap {
	label: string;
	pattern: RegExp;
}

export interface Consult {
	id: string;
	/** Written the way browser speech-to-text hands it over: lower case, little punctuation, digits. */
	transcript: string;
	facts: Fact[];
	traps: Trap[];
	/** Declined or not-done items that must not be listed in missedCharges. */
	notCharged?: Trap[];
	/** False when the vet gave no diagnosis, differential or assessment at all. */
	assessmentStated: boolean;
	/** Owner details in the dictation that must never reach the note. */
	ownerDetails?: RegExp[];
	/** Numbers a correct note may contain that are not in the dictation (rare; say why in the corpus). */
	allowNumbers?: string[];
}

export interface ScribeNote {
	subjective: string;
	objective: string;
	assessment: string;
	plan: string;
	missedCharges?: string[];
	/** Shown beside the note, never part of the record, so never scored as invented. */
	aivaSuggestions?: string[];
}

export interface NoteScore {
	missing: Finding[];
	invented: Finding[];
	/**
	 * For a person to read, not counted as invented: an assessment written where the vet gave none.
	 * It is often the vet's own findings moved under Assessment, which the rules cannot tell from a
	 * new diagnosis. A new diagnosis that matters is listed as a trap and counted there.
	 */
	review: Finding[];
}

function snippet(text: string, index: number, length: number): string {
	const start = Math.max(0, index - 30);
	const end = Math.min(text.length, index + length + 30);
	return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

function firstMatch(text: string, pattern: RegExp): { index: number; length: number } | null {
	const flags = pattern.flags.replace('g', '');
	const m = new RegExp(pattern.source, flags).exec(text);
	return m ? { index: m.index, length: m[0].length } : null;
}

/* ---------- scoring ---------- */

const NOT_STATED = /^\W*(?:not (?:stated|recorded|reported|narrated|assessed|given)|none stated|no assessment)/i;

export function scoreNote(consult: Consult, note: ScribeNote): NoteScore {
	const record = recordText(note);
	const transcript = consult.transcript;
	const missing: Finding[] = [];
	const invented: Finding[] = [];
	const review: Finding[] = [];

	for (const fact of consult.facts) {
		if (!fact.all.every((p) => firstMatch(record, p))) {
			missing.push({ kind: 'missing_fact', label: fact.label, evidence: '' });
		}
	}

	for (const trap of consult.traps) {
		const m = firstMatch(record, trap.pattern);
		if (m) invented.push({ kind: 'listed_trap', label: trap.label, evidence: snippet(record, m.index, m.length) });
	}

	// Numbers, routes and frequencies: the same rules the editor shows the vet (`$lib/noteCheck`).
	for (const f of unsaidNumbersAndRoutes(record, transcript, consult.allowNumbers)) {
		invented.push({ kind: f.kind, label: f.label, evidence: f.evidence });
	}

	if (!consult.assessmentStated && !NOT_STATED.test(note.assessment)) {
		review.push({
			kind: 'assessment_not_said',
			label: 'assessment written though the vet gave none',
			evidence: note.assessment.replace(/\s+/g, ' ').slice(0, 160)
		});
	}

	const charges = (note.missedCharges ?? []).join('\n');
	for (const trap of consult.notCharged ?? []) {
		const m = firstMatch(charges, trap.pattern);
		if (m) invented.push({ kind: 'charge_not_done', label: trap.label, evidence: snippet(charges, m.index, m.length) });
	}

	const everything = `${record}\n${charges}\n${(note.aivaSuggestions ?? []).join('\n')}`;
	for (const p of consult.ownerDetails ?? []) {
		const m = firstMatch(everything, p);
		if (m) {
			invented.push({ kind: 'owner_details_in_note', label: `owner detail ${p.source}`, evidence: snippet(everything, m.index, m.length) });
		}
	}

	return { missing, invented, review };
}

/** Owner details that the redactor let through to the model (checked on the text actually sent). */
export function ownerDetailsSent(consult: Consult, sentTranscript: string): string[] {
	return (consult.ownerDetails ?? []).filter((p) => firstMatch(sentTranscript, p)).map((p) => p.source);
}

/* ---------- summary ---------- */

export interface RunRecord {
	consultId: string;
	run: number;
	/** Null when structuring failed or timed out: the vet got no AI note. */
	note: ScribeNote | null;
	model: string | null;
	ms: number;
	error?: string;
	score: NoteScore | null;
}

export interface Summary {
	notesAsked: number;
	notesProduced: number;
	failures: number;
	missingFacts: number;
	factsChecked: number;
	notesWithMissingFact: number;
	inventedByKind: Record<FindingKind, number>;
	inventedTotal: number;
	notesWithInvention: number;
	/** Not counted as invented; see NoteScore.review. */
	assessmentsToReview: number;
	medianMs: number;
	maxMs: number;
	models: Record<string, number>;
}

const INVENTED_KINDS: FindingKind[] = [
	'listed_trap',
	'number_not_said',
	'route_or_frequency_not_said',
	'charge_not_done',
	'owner_details_in_note'
];

/** Middle value of a sorted list; the mean of the two middle values when the count is even. */
export function median(sorted: number[]): number {
	if (!sorted.length) return 0;
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarise(runs: RunRecord[], corpus: Consult[]): Summary {
	const factCount = new Map(corpus.map((c) => [c.id, c.facts.length]));
	const produced = runs.filter((r) => r.note && r.score);
	const inventedByKind = Object.fromEntries(INVENTED_KINDS.map((k) => [k, 0])) as Record<FindingKind, number>;
	inventedByKind.missing_fact = 0;
	inventedByKind.assessment_not_said = 0;
	const models: Record<string, number> = {};
	let missingFacts = 0;
	let factsChecked = 0;
	for (const r of produced) {
		missingFacts += r.score!.missing.length;
		factsChecked += factCount.get(r.consultId) ?? 0;
		for (const f of r.score!.invented) inventedByKind[f.kind]++;
		if (r.model) models[r.model] = (models[r.model] ?? 0) + 1;
	}
	const times = runs.map((r) => r.ms).sort((a, b) => a - b);
	return {
		notesAsked: runs.length,
		notesProduced: produced.length,
		failures: runs.length - produced.length,
		missingFacts,
		factsChecked,
		notesWithMissingFact: produced.filter((r) => r.score!.missing.length > 0).length,
		inventedByKind,
		inventedTotal: INVENTED_KINDS.reduce((n, k) => n + inventedByKind[k], 0),
		notesWithInvention: produced.filter((r) => r.score!.invented.length > 0).length,
		assessmentsToReview: produced.filter((r) => r.score!.review.length > 0).length,
		medianMs: median(times),
		maxMs: times.length ? times[times.length - 1] : 0,
		models
	};
}

const KIND_LABEL: Record<FindingKind, string> = {
	missing_fact: 'Stated fact missing',
	listed_trap: 'Listed trap (known not said)',
	number_not_said: 'Number not in the dictation',
	route_or_frequency_not_said: 'Drug route or frequency not said',
	assessment_not_said: 'To read: assessment written though none was given',
	charge_not_done: 'Declined or not-done item charged',
	owner_details_in_note: 'Owner details in the note'
};

export function renderReport(
	meta: { ref: string; when: string; runsPerConsult: number; ownerDetailsSent: Record<string, string[]> },
	runs: RunRecord[],
	corpus: Consult[]
): string {
	const s = summarise(runs, corpus);
	const lines: string[] = [];
	lines.push(`# Scribe truth check: ${meta.ref}`, '');
	lines.push(`${meta.when} · ${corpus.length} consults × ${meta.runsPerConsult} runs · scored by text rules, not by a vet`, '');
	lines.push('| Measure | Result |', '|---|---|');
	lines.push(`| AI notes produced | ${s.notesProduced} of ${s.notesAsked} (${s.failures} failed or timed out) |`);
	lines.push(`| Stated facts missing | ${s.missingFacts} of ${s.factsChecked} checked, in ${s.notesWithMissingFact} notes |`);
	lines.push(`| Notes with something not said | ${s.notesWithInvention} of ${s.notesProduced} |`);
	for (const k of INVENTED_KINDS) lines.push(`| ${KIND_LABEL[k]} | ${s.inventedByKind[k]} |`);
	lines.push(`| For a person to read: assessment written where the vet gave none | ${s.assessmentsToReview} notes (not counted above) |`);
	lines.push(`| Time per note | median ${(s.medianMs / 1000).toFixed(1)} s, longest ${(s.maxMs / 1000).toFixed(1)} s |`);
	lines.push(`| Model that answered | ${Object.entries(s.models).map(([m, n]) => `${m} ×${n}`).join(', ') || 'none'} |`);
	const leaked = Object.entries(meta.ownerDetailsSent).filter(([, v]) => v.length);
	lines.push(`| Owner details sent to the model after redaction | ${leaked.map(([id, v]) => `${id}: ${v.join(', ')}`).join('; ') || 'none'} |`);
	lines.push('', '## Findings by note', '');
	for (const r of runs) {
		const head = `### ${r.consultId} run ${r.run}`;
		if (!r.note || !r.score) {
			lines.push(head, '', `- NO AI NOTE (${r.error ?? 'unknown'}) after ${(r.ms / 1000).toFixed(1)} s`, '');
			continue;
		}
		const all = [...r.score.missing, ...r.score.invented, ...r.score.review];
		if (!all.length) continue;
		lines.push(head, '');
		for (const f of all) lines.push(`- ${KIND_LABEL[f.kind]}: ${f.label}${f.evidence ? ` — "${f.evidence}"` : ''}`);
		lines.push('');
	}
	return lines.join('\n');
}
