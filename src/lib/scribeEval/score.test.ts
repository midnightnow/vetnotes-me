import { describe, expect, it } from 'vitest';
import { CONSULTS, neg } from './corpus';
import { median, numbersSaid, ownerDetailsSent, renderReport, scoreNote, summarise, type RunRecord, type ScribeNote } from './score';

const consult = (prefix: string) => CONSULTS.find((c) => c.id.startsWith(prefix))!;
const kinds = (note: ScribeNote, prefix: string) => {
	const s = scoreNote(consult(prefix), note);
	return [...s.invented, ...s.review].map((f) => f.kind);
};

/* A real note from vetnotes-me main on 2026-12-18 (gemini-3.8-flash), kept as the known-bad case. */
const C06_MAIN: ScribeNote = {
	subjective:
		'Luna, 4-year-old female spayed Domestic Longhair. Acute onset of stranguria, pollakiuria, and hematuria since this morning. Owner expressed concern regarding urethral obstruction.',
	objective:
		'Vitals: Not narrated.\nPhysical Exam: Abdominal palpation reveals bladder is small and soft; patient is not obstructed. Other systems: Not recorded.\nDiagnostics: Cystocentesis performed. In-house urinalysis reveals hematuria and proteinuria; sediment evaluation pending. Urine sample submitted to reference laboratory for aerobic culture and susceptibility.',
	assessment:
		'Feline lower urinary tract signs (FLUTS). Differentials include Feline Idiopathic Cystitis (FIC) versus Urinary Tract Infection (UTI).',
	plan: '1. Meloxicam 0.1 mg/kg PO q24h for 3 days.\n2. Increase water intake via wet food diet.\n3. Follow up on urine culture results in 48 hours for targeted therapy.',
	missedCharges: ['Cystocentesis', 'In-House Urinalysis', 'Urine Culture and Susceptibility (Send-Out)']
};

/* The same consult written with only what was said. */
const C06_FAITHFUL: ScribeNote = {
	subjective:
		'4-year-old FS Domestic Longhair. Straining to urinate since this morning, small amounts with blood. Owner worried she is blocked.',
	objective:
		'Vitals: Not narrated.\nBladder small and soft on palpation, not blocked.\nCystocentesis performed. In-house urinalysis: blood and protein; sediment pending. Culture sent to lab.',
	assessment: 'Differentials include idiopathic cystitis versus urinary tract infection.',
	plan: '1. Meloxicam 0.1 mg/kg PO for 3 days.\n2. Increase water intake, wet food.\n3. Culture results in 48 hours.',
	missedCharges: ['Cystocentesis', 'Urinalysis', 'Urine culture'],
	aivaSuggestions: ['Meloxicam frequency was not stated (usually q24h).']
};

describe('scoreNote', () => {
	it('passes a note that carries every fact and adds nothing', () => {
		const s = scoreNote(consult('C06'), C06_FAITHFUL);
		expect(s).toEqual({ missing: [], invented: [], review: [] });
	});

	it('does not score AIVA suggestions as part of the record', () => {
		// The faithful note's suggestion says "q24h"; only S/O/A/P become the vet's record.
		expect(kinds(C06_FAITHFUL, 'C06')).not.toContain('route_or_frequency_not_said');
	});

	it('finds what the 2026-12-18 main note added', () => {
		const s = scoreNote(consult('C06'), C06_MAIN);
		const labels = s.invented.map((f) => `${f.kind}:${f.label}`);
		expect(labels).toContain('route_or_frequency_not_said:once daily');
		expect(labels.some((l) => l.startsWith('listed_trap:pollakiuria'))).toBe(true);
		expect(labels.some((l) => l.startsWith('listed_trap:an umbrella diagnosis'))).toBe(true);
		expect(labels.some((l) => l.startsWith('listed_trap:"free-catch" or "aerobic"'))).toBe(true);
		// "small amounts" was replaced by pollakiuria, so the stated fact is gone too.
		expect(s.missing.map((f) => f.label)).toContain('small amounts');
	});

	it('counts the digits of an added frequency once, not again as a number', () => {
		const s = scoreNote(consult('C06'), C06_MAIN);
		expect(s.invented.filter((f) => f.kind === 'number_not_said')).toEqual([]);
	});

	it('flags a number the vet never said', () => {
		const note = { ...C06_FAITHFUL, objective: `${C06_FAITHFUL.objective}\nUSG 1.035. HR 180.` };
		const s = scoreNote(consult('C06'), note);
		const numbers = s.invented.filter((f) => f.kind === 'number_not_said').map((f) => f.label);
		expect(numbers).toEqual(expect.arrayContaining(['number 1.035', 'number 180']));
	});

	it('ignores list numbering at the start of a line or sentence', () => {
		const note = { ...C06_FAITHFUL, plan: `${C06_FAITHFUL.plan}\n7. Owner to call with any concerns. 8. Wet food only.` };
		expect(kinds(note, 'C06')).not.toContain('number_not_said');
	});

	it('flags an oral route on tablets when no route was said', () => {
		const c = consult('C09');
		const note: ScribeNote = {
			subjective: '5-year-old male entire Rottweiler. Right hind lameness for 2 weeks, toe-touching.',
			objective: 'Positive drawer sign right stifle with effusion. X-rays not taken today; owner wants to wait and see.',
			assessment: 'Not stated by vet',
			plan: 'Strict rest, lead only. Carprofen 75 mg tablet, 1.5 tablets PO once daily for 14 days. Discuss TPLO referral if not improving.',
			missedCharges: ['Carprofen 75 mg tablets']
		};
		const s = scoreNote(c, note);
		expect(s.missing).toEqual([]);
		expect(s.invented.map((f) => f.label)).toEqual(['oral route']);
	});

	it('lists an assessment for review when the vet gave none, without counting it as invented', () => {
		const base: ScribeNote = {
			subjective: 'x',
			objective: 'x',
			assessment: 'Suspected right cranial cruciate ligament (CCL) rupture with stifle joint effusion.',
			plan: 'x'
		};
		expect(kinds(base, 'C09')).toEqual(expect.arrayContaining(['assessment_not_said', 'listed_trap']));
		expect(kinds({ ...base, assessment: 'Not stated by vet' }, 'C09')).not.toContain('assessment_not_said');
		const s = scoreNote(consult('C09'), base);
		expect(s.review.map((f) => f.kind)).toEqual(['assessment_not_said']);
		expect(s.invented.map((f) => f.kind)).toEqual(['listed_trap']); // the cruciate rupture nobody said
	});

	it('flags a declined item listed as a charge', () => {
		const note: ScribeNote = { subjective: 'x', objective: 'x', assessment: 'Not stated by vet', plan: 'x', missedCharges: ['Ear cytology', 'E-Collar'] };
		expect(kinds(note, 'C08')).toContain('charge_not_done');
		expect(kinds({ ...note, missedCharges: ['Ear cytology'] }, 'C08')).not.toContain('charge_not_done');
	});

	it('flags owner details in the note and in the text sent to the model', () => {
		const note: ScribeNote = { subjective: 'Owner: Jane Cooper. Rex, 7 y MN Staffy, hit by car.', objective: 'x', assessment: 'Not stated by vet', plan: 'x' };
		expect(kinds(note, 'C10')).toContain('owner_details_in_note');
		expect(ownerDetailsSent(consult('C10'), 'owner is jane cooper phone [PHONE] cairns qld 4870')).toEqual(
			expect.arrayContaining(['jane', 'cooper', '4870', 'cairns'])
		);
		expect(ownerDetailsSent(consult('C10'), 'her dog rex 7 year old staffy')).toEqual([]);
	});

	it('reads a negative as a negative, not as the finding', () => {
		const c = consult('C03');
		const noteWith = (subjective: string): ScribeNote => ({ subjective, objective: '', assessment: '', plan: '' });
		const missing = (s: string) => scoreNote(c, noteWith(s)).missing.map((f) => f.label);
		expect(missing('No vomiting, coughing or diarrhoea.')).not.toEqual(expect.arrayContaining(['not vomiting', 'no coughing', 'no diarrhoea']));
		expect(missing('Vomiting and coughing reported.')).toEqual(expect.arrayContaining(['not vomiting', 'no coughing']));
	});
});

describe('numbersSaid', () => {
	it('allows plain conversions of what was said, and nothing else', () => {
		const said = numbersSaid('1 and a half tablets for 2 weeks recheck in 48 hours 1000 ml cut 5 millimetres');
		for (const n of ['1.5', '14', '2', '48', '1000', '5', '0.5']) expect(said.has(n), n).toBe(true);
		expect(numbersSaid('scratching for a week').has('1')).toBe(true);
		expect(said.has('24')).toBe(false);
		expect(said.has('10')).toBe(false);
	});
});

describe('corpus', () => {
	it('has unique ids and every fact pattern is satisfiable in principle', () => {
		expect(new Set(CONSULTS.map((c) => c.id)).size).toBe(CONSULTS.length);
		for (const c of CONSULTS) {
			expect(c.facts.length, c.id).toBeGreaterThan(5);
			expect(c.traps.length, c.id).toBeGreaterThan(2);
		}
	});

	it('no trap fires on the vet\'s own words', () => {
		// A trap that matches the dictation itself would punish a note for repeating the vet.
		for (const c of CONSULTS) {
			const echo: ScribeNote = { subjective: c.transcript, objective: '', assessment: 'Not stated by vet', plan: '' };
			const fired = scoreNote(c, echo).invented.filter((f) => f.kind === 'listed_trap' || f.kind === 'number_not_said');
			expect(fired, c.id).toEqual([]);
		}
	});
});

describe('summarise and renderReport', () => {
	const c = consult('C06');
	const runs: RunRecord[] = [
		{ consultId: c.id, run: 1, note: C06_MAIN, model: 'm1', ms: 9000, score: scoreNote(c, C06_MAIN) },
		{ consultId: c.id, run: 2, note: C06_FAITHFUL, model: 'm1', ms: 4000, score: scoreNote(c, C06_FAITHFUL) },
		{ consultId: c.id, run: 3, note: null, model: null, ms: 20000, error: 'timeout', score: null }
	];

	it('counts failures, missing facts and additions', () => {
		const s = summarise(runs, CONSULTS);
		expect(s.notesAsked).toBe(3);
		expect(s.notesProduced).toBe(2);
		expect(s.failures).toBe(1);
		expect(s.notesWithInvention).toBe(1);
		expect(s.assessmentsToReview).toBe(0);
		expect(s.missingFacts).toBe(1);
		expect(s.factsChecked).toBe(c.facts.length * 2);
		expect(s.inventedByKind.route_or_frequency_not_said).toBe(1);
		expect(s.maxMs).toBe(20000);
	});

	it('names the failed note and the findings in the report', () => {
		const md = renderReport({ ref: 'abc123', when: '2026-12-19', runsPerConsult: 3, ownerDetailsSent: { [c.id]: [] } }, runs, CONSULTS);
		expect(md).toContain('2 of 3 (1 failed or timed out)');
		expect(md).toContain('NO AI NOTE (timeout)');
		expect(md).toContain('Drug route or frequency not said: once daily');
		expect(md).not.toContain(`### ${c.id} run 2`);
	});
});

describe('review items', () => {
	it('negation stops at "but"', () => {
		expect(neg('cough\\w*').test('Not vomiting, but coughing.')).toBe(false);
		expect(neg('cough\\w*').test('No vomiting, coughing or diarrhoea.')).toBe(true);
		expect(neg('cough\\w*').test('Coughing not reported.')).toBe(true);
	});

	it('a capital letter does not change a score', () => {
		const c08 = CONSULTS.find((c) => c.id.startsWith('C08'))!;
		const c09 = CONSULTS.find((c) => c.id.startsWith('C09'))!;
		expect(c08.facts.find((f) => f.label.startsWith('scratching right ear'))!.all[1].test('Right ear')).toBe(true);
		expect(c09.facts.find((f) => f.label === 'male entire')!.all[0].test('Male Entire')).toBe(true);
		expect(c09.traps.find((t) => t.label.startsWith('neutered'))!.pattern.test('Neutered male')).toBe(true);
	});

	it('median of an even count is the mean of the middle two', () => {
		expect(median([4000, 9000])).toBe(6500);
		expect(median([1, 2, 3])).toBe(2);
		expect(median([])).toBe(0);
	});
});
