/**
 * Checks an AI-drafted note against what is already known: the vet's own dictation and,
 * when one is selected, the patient's record.
 *
 * Pure text rules, no model and no network, so the same note always gets the same flags.
 * It runs in the editor after every AI draft, and the scribe truth check
 * (`scribeEval/score.ts`) uses the same rules, so what is measured is what the vet sees.
 *
 * WHAT IT FINDS
 * - a number in the note that is not in the dictation;
 * - a drug route or frequency in the note that was not said;
 * - a species or sex in the note that differs from the one said;
 * - a species said that differs from the selected patient's record (wrong patient picked).
 *
 * WHAT IT DOES NOT FIND
 * - an added diagnosis, sign or piece of advice that has no number, route or frequency in it.
 *   On the 2026-12-18 test those were about three in four of the model's additions.
 *
 * It only flags. It never changes the note: the vet signs it, so the vet decides.
 * Kept free of browser and server imports so the editor, the eval and vitest can all load it.
 */

import { maskOwnerDetails } from './ownerPrivacy';

export type NoteFlagKind =
	| 'age_missing' | 'breed_missing' | 'test_not_said' | 'owner_identifier'
	| 'number_not_said'
	| 'route_or_frequency_not_said'
	| 'species_conflict'
	| 'sex_conflict'
	| 'patient_species_conflict';

export interface NoteFlag {
	kind: NoteFlagKind;
	/** Short name of what was found, e.g. "number 120", "once daily". */
	label: string;
	/** The piece of the note that triggered it (empty when the note is not the source). */
	evidence: string;
	/** Which part of the note it is in, when it is in one. */
	section?: 'Subjective' | 'Objective' | 'Assessment' | 'Plan';
	/** One plain sentence for the vet. */
	message: string;
}

export interface CheckableNote {
	subjective: string;
	objective: string;
	assessment: string;
	plan: string;
	/** Shown beside the note, never part of the record, so never checked. */
	aivaSuggestions?: string[];
}

export interface KnownPatient {
	name?: string;
	/** As written on the record. Leave out when the record has none: never pass a default. */
	species?: string;
}

/** The editor's note type is loosely typed; take the four record fields as text. */
export function asCheckable(note: Record<string, unknown>): CheckableNote {
	const text = (v: unknown) => (typeof v === 'string' ? v : '');
	return {
		subjective: text(note.subjective),
		objective: text(note.objective),
		assessment: text(note.assessment),
		plan: text(note.plan)
	};
}

/** The text that becomes the vet's record. Suggestions are deliberately left out. */
export function recordText(note: CheckableNote): string {
	return [note.subjective, note.objective, note.assessment, note.plan].join('\n');
}

function snippet(text: string, index: number, length: number): string {
	const start = Math.max(0, index - 30);
	const end = Math.min(text.length, index + length + 30);
	return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

function firstMatch(text: string, pattern: RegExp): { index: number; length: number; text: string } | null {
	const flags = pattern.flags.replace('g', '');
	const m = new RegExp(pattern.source, flags).exec(text);
	return m ? { index: m.index, length: m[0].length, text: m[0] } : null;
}

/* ---------- numbers ---------- */

const NUMBER = /\d+(?:\.\d+)?/g;

function canonical(n: string): string {
	return String(Number(n));
}

const UNITS: Record<string, number> = {
	zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
	eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
	eighteen: 18, nineteen: 19
};
const TENS: Record<string, number> = {
	twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
};
const UNIT_WORDS = Object.keys(UNITS).join('|');
const TENS_WORDS = Object.keys(TENS).join('|');

/**
 * "3 point 2 5" is 3.25. The digits after the first may also be the next number ("38 point 5
 * 3 days"), so the plain reading is kept beside the joined one.
 */
function decimal(whole: string, frac: string): string {
	const digits = frac.split(' ');
	if (digits.length === 1) return `${whole}.${frac}`;
	return `${whole}.${digits.join('')} ${whole}.${digits[0]} ${digits.slice(1).join(' ')}`;
}

/**
 * Speech-to-text often writes small numbers as words ("thirty eight point five", "one hundred
 * and eight"). Rewrite them as digits so the rules below read them like any other number.
 */
export function spokenNumbersToDigits(text: string): string {
	return text
		.toLowerCase()
		.replace(new RegExp(`\\b(${TENS_WORDS})[\\s-]+(one|two|three|four|five|six|seven|eight|nine)\\b`, 'g'), (_m, t: string, u: string) =>
			String(TENS[t] + UNITS[u])
		)
		.replace(new RegExp(`\\b(${TENS_WORDS})\\b`, 'g'), (_m, t: string) => String(TENS[t]))
		.replace(new RegExp(`\\b(${UNIT_WORDS})\\b`, 'g'), (_m, u: string) => String(UNITS[u]))
		.replace(/\b(\d) hundred(?: and)? (\d{1,2})\b/g, (_m, h: string, r: string) => String(Number(h) * 100 + Number(r)))
		.replace(/\b(\d) hundred\b/g, (_m, h: string) => String(Number(h) * 100))
		.replace(/\b(\d+) point (\d+(?: \d\b)*)/g, (_m, whole: string, frac: string) => decimal(whole, frac))
		.replace(/\bpoint (\d+(?: \d\b)*)/g, (_m, frac: string) => decimal('0', frac));
}

/** Every number the vet said, plus the plain unit conversions a note may fairly make. */
export function numbersSaid(transcript: string, allow: string[] = []): Set<string> {
	const words = transcript.toLowerCase();
	const t = spokenNumbersToDigits(transcript);
	const said = new Set<string>((t.match(NUMBER) ?? []).map(canonical));
	const add = (v: number) => {
		if (Number.isFinite(v)) said.add(String(Number(v.toFixed(3))));
	};
	if (/\b(?:a|an|one|once)\b/.test(words)) add(1); // "for a week", "once daily"
	if (/\b(?:two|twice)\b/.test(words)) add(2);
	if (/\bhalf\b/.test(words)) add(0.5);
	if (/\bquarter\b/.test(words)) add(0.25);
	for (const m of t.matchAll(/(\d+) and a half/g)) add(Number(m[1]) + 0.5);
	for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*weeks?\b/g)) add(Number(m[1]) * 7);
	for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*days?\b/g)) {
		add(Number(m[1]) * 24);
		if (Number(m[1]) % 7 === 0) add(Number(m[1]) / 7);
	}
	for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*hours?\b/g)) {
		add(Number(m[1]) * 60);
		if (Number(m[1]) % 24 === 0) add(Number(m[1]) / 24);
	}
	for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*(?:millimetres?|millimeters?|mm)\b/g)) add(Number(m[1]) / 10);
	for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*(?:ml|millilitres?|milliliters?)\b/g)) {
		if (Number(m[1]) >= 1000) add(Number(m[1]) / 1000);
	}
	for (const a of allow) said.add(canonical(a));
	return said;
}

/**
 * "1. Rest" / "2) Recheck" at the start of a line or sentence is list numbering, not a clinical
 * number. Replaced with spaces of the same length so positions in the text do not move.
 */
function withoutListNumbers(text: string): string {
	const blank = (s: string) => ' '.repeat(s.length);
	return text
		.replace(/^\s*\d+[.)]\s+/gm, blank)
		.replace(/([.;:]\s+)(\d+[.)]\s+)(?=[A-Z])/g, (_m, lead: string, num: string) => lead + blank(num));
}

/** "1/2 tablet" is fair when the vet said "half a tablet". Blank fractions whose value was said. */
function withoutSaidFractions(text: string, said: Set<string>): string {
	return text.replace(/(?<![\d./])(\d+)\/(\d+)(?![\d./])/g, (m, a: string, b: string) => {
		const value = Number(b) === 0 ? NaN : Number((Number(a) / Number(b)).toFixed(3));
		return said.has(String(value)) ? ' '.repeat(m.length) : m;
	});
}

/* ---------- routes and frequencies ---------- */

interface RouteRule {
	label: string;
	/** In the note. Abbreviations are case-sensitive so "im" and "sc" inside words never match. */
	note: RegExp;
	/** In the dictation: any wording that justifies it. */
	said: RegExp;
}

const ROUTE_RULES: RouteRule[] = [
	{ label: 'oral route', note: /\bPO\b|\b[Pp]er os\b|\b[Oo]rally\b|\b[Bb]y mouth\b/, said: /\b(by mouth|oral|orally|per os|po)\b/i },
	{ label: 'subcutaneous route', note: /\b(SC|SQ|S\/C)\b|\b[Ss]ubcut\w*/, said: /\b(subcut\w*|under the skin|sc|sq|s\/c)\b/i },
	{ label: 'intravenous route', note: /\bIV\b|\b[Ii]ntravenous\w*/, said: /\b(iv|intravenous\w*)\b/i },
	{ label: 'intramuscular route', note: /\bIM\b|\b[Ii]ntramuscular\w*/, said: /\b(im|intramuscular\w*|into the muscle)\b/i },
	{
		label: 'once daily',
		note: /\b(SID|QD)\b|\b[Qq]\s?24\s?h\w*|\b[Oo]nce (?:daily|a day|per day)\b|\b[Ee]very 24 h\w*/,
		// "twice daily" and "3 times daily" are not once daily.
		said: /\b(once (?:daily|a day|per day)|every 24 hours|every day|sid|qd|q\s?24\s?h\w*|(?<!\b(?:twice|times)\s)daily)\b/i
	},
	{
		label: 'twice daily',
		note: /\bBID\b|\b[Qq]\s?12\s?h\w*|\b[Tt]wice (?:daily|a day|per day)\b|\b[Ee]very 12 h\w*/,
		said: /\b(twice|bid|every 12 hours|2 times (?:a day|daily|per day)|q\s?12\s?h\w*)\b/i
	},
	{
		label: 'three times daily',
		note: /\bTID\b|\b[Qq]\s?8\s?h\w*|\b(?:[Tt]hree|3) times (?:daily|a day|per day)\b|\b[Ee]very 8 h\w*/,
		said: /\b((?:three|3) times|tid|every 8 hours|q\s?8\s?h\w*)\b/i
	}
];

/** q6h, q8-12h and the like: fair only if the vet said "every N hours". */
const Q_INTERVAL = /\bq\s?(\d+)(?:\s?-\s?(\d+))?\s?(?:h|hr|hrs|hours?)\b/gi;

interface Found {
	kind: 'number_not_said' | 'route_or_frequency_not_said';
	label: string;
	/** What was written in the note, exactly. */
	text: string;
	index: number;
	evidence: string;
}

/**
 * Numbers, routes and frequencies in `record` that the dictation does not support.
 * `allowNumbers` is for the eval corpus only (numbers a correct note may contain).
 */
export function unsaidNumbersAndRoutes(record: string, transcript: string, allowNumbers: string[] = []): Found[] {
	const found: Found[] = [];
	// Roman murmur grades neither assert nor justify an IV medication route.
	const grade = /\b(?:grade\s+IV\b|IV\s*\/\s*VI\b)/gi;
	const spoken = spokenNumbersToDigits(transcript.replace(grade, ' '));
	const blankAll = (text: string, pattern: RegExp) => text.replace(pattern, (m) => ' '.repeat(m.length));

	// Routes and frequencies. Matched text is blanked so its digits are not counted again below.
	let rest = blankAll(withoutListNumbers(record), grade);
	for (const rule of ROUTE_RULES) {
		const m = firstMatch(rest, rule.note);
		if (m && !rule.said.test(spoken)) {
			found.push({ kind: 'route_or_frequency_not_said', label: rule.label, text: m.text, index: m.index, evidence: snippet(rest, m.index, m.length) });
		}
		rest = blankAll(rest, new RegExp(rule.note.source, 'g'));
	}
	for (const m of rest.matchAll(Q_INTERVAL)) {
		const hours = [m[1], m[2]].filter(Boolean);
		const saidIt =
			hours.every((h) => new RegExp(`every ${h} hours?`, 'i').test(spoken)) ||
			spoken.replace(/\s+/g, '').includes(m[0].toLowerCase().replace(/\s+/g, ''));
		if (!saidIt) {
			found.push({
				kind: 'route_or_frequency_not_said',
				label: `interval ${m[0]}`,
				text: m[0],
				index: m.index ?? 0,
				evidence: snippet(rest, m.index ?? 0, m[0].length)
			});
		}
	}
	rest = blankAll(rest, Q_INTERVAL);

	const said = numbersSaid(transcript, allowNumbers);
	rest = withoutSaidFractions(rest, said);
	const seen = new Set<string>();
	for (const m of rest.matchAll(NUMBER)) {
		const n = canonical(m[0]);
		if (said.has(n) || seen.has(n)) continue;
		seen.add(n);
		found.push({ kind: 'number_not_said', label: `number ${m[0]}`, text: m[0], index: m.index ?? 0, evidence: snippet(rest, m.index ?? 0, m[0].length) });
	}
	return found;
}

/* ---------- species and sex ---------- */

interface Group {
	/** Plain name used in the message to the vet. */
	name: string;
	/** Matches the group in a note or a dictation. */
	pattern: RegExp;
}

const SPECIES: Group[] = [
	{ name: 'dog', pattern: /\b(?:dogs?|canines?|pupp(?:y|ies)|bitch)\b/i },
	{ name: 'cat', pattern: /\b(?:cats?|felines?|kittens?)\b/i },
	{ name: 'horse', pattern: /\b(?:horses?|equines?|mares?|geldings?|stallions?|foals?|pon(?:y|ies))\b/i },
	{ name: 'rabbit', pattern: /\b(?:rabbits?|bunn(?:y|ies)|lagomorphs?)\b/i },
	{ name: 'guinea pig', pattern: /\b(?:guinea pigs?|cav(?:y|ies))\b/i },
	{ name: 'ferret', pattern: /\bferrets?\b/i },
	{ name: 'bird', pattern: /\b(?:birds?|avian|parrots?|budgies?|budgerigars?|cockatiels?|cockatoos?|chickens?|hens?)\b/i },
	{ name: 'cow', pattern: /\b(?:cows?|bovines?|cal(?:f|ves)|heifers?|steers?|cattle)\b/i }
];

/** Explicit words only. "He" and "she" are used too loosely in a consult to count. */
const SEX_SAID: Group[] = [
	{ name: 'male', pattern: /\b(?:male|castrated|gelding|stallion|tomcat)\b/i },
	{ name: 'female', pattern: /\b(?:female|spa?e?yed|spa?e?y|bitch|mare)\b/i }
];
/** In a note the abbreviations count too. Case-sensitive so "me" and "fe" in words never match. */
const SEX_NOTE: Group[] = [
	{ name: 'male', pattern: /\b(?:[Mm]ale|[Cc]astrated|MN|MC|ME|M\/N)\b/ },
	{ name: 'female', pattern: /\b(?:[Ff]emale|[Ss]pa?e?yed|FS|FN|FE|F\/S)\b/ }
];

function groupsIn(text: string, groups: Group[]): string[] {
	return groups.filter((g) => g.pattern.test(text)).map((g) => g.name);
}

const an = (name: string) => (/^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`);
const list = (names: string[]) => names.join(' and ');

/* ---------- the check ---------- */

const SECTIONS = ['Subjective', 'Objective', 'Assessment', 'Plan'] as const;

/** Which part of the note a position in `recordText` falls in. */
function sectionAt(note: CheckableNote, index: number): NoteFlag['section'] {
	const parts = [note.subjective, note.objective, note.assessment, note.plan];
	let end = 0;
	for (let i = 0; i < parts.length; i++) {
		end += parts[i].length + 1;
		if (index < end) return SECTIONS[i];
	}
	return 'Plan';
}

function routeMessage(label: string, text: string): string {
	if (label.endsWith('route')) return `"${text}" is in the note, but you did not say a route (${label.replace(' route', '')}).`;
	if (label.startsWith('interval')) return `"${text}" is in the note, but you did not say how often.`;
	return `"${text}" is in the note, but you did not say how often (${label}).`;
}

/**
 * Check a drafted note against the dictation it came from and the selected patient.
 * Pass the dictation as the vet said it (before owner details are masked).
 * Returns nothing to show when the list is empty.
 */
export function checkNote(note: CheckableNote, transcript: string, patient?: KnownPatient | null): NoteFlag[] {
	const flags: NoteFlag[] = [];
	const record = recordText(note);

	const speciesSaid = groupsIn(transcript, SPECIES);

	// The selected patient first: a wrong patient matters more than a wrong word.
	const onRecord = patient?.species ? groupsIn(patient.species, SPECIES)[0] : undefined;
	if (onRecord && speciesSaid.length && !speciesSaid.includes(onRecord)) {
		const who = patient?.name ? `The selected patient, ${patient.name},` : 'The selected patient';
		flags.push({
			kind: 'patient_species_conflict',
			label: `patient recorded as ${onRecord}`,
			evidence: '',
			message: `You said ${list(speciesSaid)}. ${who} is recorded as ${an(onRecord)}. Check you have the right patient.`
		});
	}

	if (speciesSaid.length) {
		for (const g of SPECIES) {
			if (speciesSaid.includes(g.name)) continue;
			const m = firstMatch(record, g.pattern);
			if (!m) continue;
			flags.push({
				kind: 'species_conflict',
				label: `species ${g.name}`,
				evidence: snippet(record, m.index, m.length),
				section: sectionAt(note, m.index),
				message: `The note says ${g.name}. You said ${list(speciesSaid)}.`
			});
		}
	}

	const sexSaid = groupsIn(transcript, SEX_SAID);
	if (sexSaid.length) {
		for (const g of SEX_NOTE) {
			if (sexSaid.includes(g.name)) continue;
			const m = firstMatch(record, g.pattern);
			if (!m) continue;
			flags.push({
				kind: 'sex_conflict',
				label: `sex ${g.name}`,
				evidence: snippet(record, m.index, m.length),
				section: sectionAt(note, m.index),
				message: `The note says ${g.name}. You said ${list(sexSaid)}.`
			});
		}
	}

	for (const f of unsaidNumbersAndRoutes(record, transcript)) {
		flags.push({
			kind: f.kind,
			label: f.label,
			evidence: f.evidence,
			section: sectionAt(note, f.index),
			message:
				f.kind === 'number_not_said'
					? `The number ${f.text} is in the note but not in your dictation.`
					: routeMessage(f.label, f.text)
		});
	}


	// Review cues only. Never reconstruct details from the selected patient's file.
	const age = /\b(\d{1,2})[ -]*(?:years?[ -]*old|yrs?\b|y\/?o\b)/i.exec(transcript);
	if (age && !new RegExp('\\b' + age[1] + '[ -]*(?:years?\\b|yrs?\\b|y\\/?o\\b)', 'i').test(record)) {
		flags.push({kind: 'age_missing', label: 'age', evidence: '', message: 'Check the recorded age against the dictation.'});
	}
	const breeds = [/\bcavalier king charles spaniel\b|\bckcs\b/i, /\bdomestic short[ -]?hair\b|\bdsh\b/i,
		/\bdomestic long[ -]?hair\b|\bdlh\b/i, /\blabrador\b|\blab retriever\b/i, /\bgerman shepherd\b|\bgsd\b/i];
	if (breeds.some(pattern => pattern.test(transcript) && !pattern.test(record))) {
		flags.push({kind: 'breed_missing', label: 'breed', evidence: '', message: 'Check the recorded breed against the dictation.'});
	}
	const sensitivity = /\bculture\s*(?:and|&|with|\+|\/)\s*(?:sensitiv(?:ity|ities)|susceptibility)\b|\bc\s*&\s*s\b/i;
	if (sensitivity.test(record) && !sensitivity.test(transcript) && !/\b(?:susceptibility|sensitivities|sensitivity testing)\b/i.test(transcript)) {
		flags.push({kind: 'test_not_said', label: 'susceptibility', evidence: '', message: 'Check susceptibility testing. Culture alone does not establish that it was requested.'});
	}
	if (maskOwnerDetails(record) !== record) {
		flags.push({kind: 'owner_identifier', label: 'owner details', evidence: '', message: 'Check for identifying owner details before sharing.'});
	}
	return flags;
}
