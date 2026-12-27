import { describe, expect, it } from 'vitest';
import { checkNote, numbersSaid, type CheckableNote } from './noteCheck';
import { CONSULTS } from './scribeEval/corpus';

const note = (over: Partial<CheckableNote> = {}): CheckableNote => ({
	subjective: 'Not recorded',
	objective: 'Not recorded',
	assessment: 'Not stated by vet',
	plan: 'Not recorded',
	...over
});

const kinds = (n: CheckableNote, transcript: string, patient?: { name?: string; species?: string } | null) =>
	checkNote(n, transcript, patient).map((f) => f.kind);

describe('checkNote: numbers', () => {
	const said = 'weight 32.4 kilos temperature 38.9 meloxicam 0.1 mg per kilo by mouth for 3 days';

	it('says nothing when every number was said', () => {
		expect(checkNote(note({ objective: 'Weight 32.4 kg. Temp 38.9.', plan: 'Meloxicam 0.1 mg/kg PO for 3 days.' }), said)).toEqual([]);
	});

	it('flags a number that was never said', () => {
		const flags = checkNote(note({ objective: 'Weight 32.4 kg. HR 120.' }), said);
		expect(flags).toHaveLength(1);
		expect(flags[0].kind).toBe('number_not_said');
		expect(flags[0].section).toBe('Objective');
		expect(flags[0].message).toContain('120');
	});

	it('flags a changed number (the weight said was 32.4)', () => {
		expect(kinds(note({ objective: 'Weight 34.2 kg.' }), said)).toEqual(['number_not_said']);
	});

	it('does not treat list numbering as a clinical number', () => {
		expect(checkNote(note({ plan: '1. Meloxicam 0.1 mg/kg PO for 3 days.\n2. Rest.\n3. Recheck.\n4. Diet.' }), said)).toEqual([]);
	});

	it('reports the same unsaid number once', () => {
		expect(kinds(note({ objective: 'HR 120.', plan: 'Recheck HR 120.' }), said)).toEqual(['number_not_said']);
	});
});

describe('checkNote: numbers the way speech-to-text writes them', () => {
	it('accepts numbers spoken as words', () => {
		const t = 'temperature thirty eight point five weight twelve kilos recheck in ten days tooth one hundred and eight';
		expect(checkNote(note({ objective: 'Temp 38.5. Weight 12 kg. Tooth 108.', plan: 'Recheck 10 days.' }), t)).toEqual([]);
	});

	it('accepts a half written as 0.5 or 1/2', () => {
		const t = 'give half a tablet twice daily';
		expect(checkNote(note({ plan: 'Give 1/2 tablet BID.' }), t)).toEqual([]);
		expect(checkNote(note({ plan: 'Give 0.5 tablet BID.' }), t)).toEqual([]);
	});

	it('still flags a number that was not spoken', () => {
		expect(kinds(note({ objective: 'Temp 39.5.' }), 'temperature thirty eight point five')).toEqual(['number_not_said']);
	});

	it('reads every digit after "point"', () => {
		expect(checkNote(note({ plan: 'Medetomidine 0.05 mg/kg.' }), 'medetomidine zero point zero five mg per kilo')).toEqual([]);
		expect(checkNote(note({ objective: 'Weight 3.25 kg.' }), 'weight three point two five kilos')).toEqual([]);
		// "38 point 5" followed by another number keeps its plain reading too
		expect(checkNote(note({ objective: 'Temp 38.5.', plan: 'Rest 3 days.' }), 'temperature 38 point 5 3 days rest')).toEqual([]);
	});

	it('numbersSaid reads spoken numbers', () => {
		const said = numbersSaid('forty two kilos and three point two then twenty mils');
		expect(said.has('42')).toBe(true);
		expect(said.has('3.2')).toBe(true);
		expect(said.has('20')).toBe(true);
	});
});

describe('checkNote: drug routes and frequencies', () => {
	it('flags a frequency that was not said (the meloxicam q24h case)', () => {
		const flags = checkNote(note({ plan: 'Meloxicam 0.1 mg/kg PO q24h for 3 days.' }), 'meloxicam 0.1 mg per kilo by mouth for 3 days');
		expect(flags.map((f) => f.kind)).toEqual(['route_or_frequency_not_said']);
		expect(flags[0].message).toMatch(/once daily/);
		expect(flags[0].section).toBe('Plan');
	});

	it('flags a route that was not said', () => {
		expect(kinds(note({ plan: 'Buprenorphine PO for 3 days.' }), 'buprenorphine at home for 3 days')).toEqual(['route_or_frequency_not_said']);
	});

	it('flags an interval that was not said', () => {
		expect(kinds(note({ plan: 'Buprenorphine q8-12h for 3 days.' }), 'buprenorphine at home for 3 days')).toEqual(['route_or_frequency_not_said']);
	});

	it('accepts an abbreviation the vet used themselves', () => {
		expect(checkNote(note({ plan: 'Maropitant 1 mg/kg S/C q24h.' }), 'maropitant 1 mg per kilo s/c q24h')).toEqual([]);
		expect(checkNote(note({ plan: 'Gabapentin 100 mg PO q12h.' }), 'gabapentin 100 mg po q12h')).toEqual([]);
	});

	it('does not take "twice daily" as once daily', () => {
		expect(kinds(note({ plan: 'Amoxyclav 250 mg PO SID.' }), 'amoxyclav 250 mg by mouth twice daily')).toEqual(['route_or_frequency_not_said']);
		expect(kinds(note({ plan: 'Amoxyclav 250 mg PO SID.' }), 'amoxyclav 250 mg by mouth three times daily')).toEqual(['route_or_frequency_not_said']);
		expect(checkNote(note({ plan: 'Amoxyclav 250 mg PO SID.' }), 'amoxyclav 250 mg by mouth daily')).toEqual([]);
	});

	it('accepts an abbreviation of what was said', () => {
		expect(checkNote(note({ plan: 'Amoxyclav 250 mg PO BID for 7 days.' }), 'amoxyclav 250 mg by mouth twice daily for 7 days')).toEqual([]);
	});
});

describe('checkNote: species', () => {
	it('flags a species in the note that differs from the one said', () => {
		const flags = checkNote(note({ subjective: '4-year-old FS feline, vomiting.' }), 'this is a 4 year old female spayed dog vomiting');
		expect(flags.map((f) => f.kind)).toEqual(['species_conflict']);
		expect(flags[0].message).toBe('The note says cat. You said dog.');
	});

	it('accepts canine for dog and feline for cat', () => {
		expect(checkNote(note({ subjective: 'Canine, vomiting.' }), 'this dog is vomiting')).toEqual([]);
		expect(checkNote(note({ subjective: 'Feline, vomiting.' }), 'this kitten is vomiting')).toEqual([]);
	});

	it('does not flag when the vet named no species (a breed implies one)', () => {
		expect(checkNote(note({ subjective: 'Canine, Labrador, vomiting.' }), 'this is a labrador vomiting')).toEqual([]);
	});

	it('does not read cat inside catheter', () => {
		expect(checkNote(note({ plan: 'IV catheter placed.' }), 'this dog had an iv catheter placed')).toEqual([]);
	});
});

describe('checkNote: sex', () => {
	it('flags a sex in the note that differs from the one said', () => {
		const flags = checkNote(note({ subjective: '6-year-old MN Labrador.' }), 'a 6 year old female spayed labrador');
		expect(flags.map((f) => f.kind)).toEqual(['sex_conflict']);
		expect(flags[0].message).toBe('The note says male. You said female.');
	});

	it('accepts the usual abbreviations', () => {
		expect(checkNote(note({ subjective: '6-year-old MN Labrador.' }), 'a 6 year old male neutered labrador')).toEqual([]);
		expect(checkNote(note({ subjective: '4-year-old FS DLH.' }), 'a 4 year old spayed domestic longhair')).toEqual([]);
	});

	it('does not read male inside female', () => {
		expect(checkNote(note({ subjective: 'Female, entire.' }), 'an entire female kelpie')).toEqual([]);
	});

	it('does not guess from he or she', () => {
		expect(checkNote(note({ subjective: 'Male Labrador.' }), 'she has been vomiting')).toEqual([]);
	});
});

describe('checkNote: the selected patient', () => {
	it('warns when the species said is not the selected patient’s', () => {
		const flags = checkNote(note({ subjective: 'Cat, vomiting.' }), 'this cat has been vomiting', { name: 'Bella', species: 'Canine' });
		expect(flags.map((f) => f.kind)).toEqual(['patient_species_conflict']);
		expect(flags[0].message).toBe('You said cat. The selected patient, Bella, is recorded as a dog. Check you have the right patient.');
	});

	it('is quiet when they agree, whatever the wording on the record', () => {
		expect(checkNote(note({ subjective: 'Dog, vomiting.' }), 'this dog has been vomiting', { name: 'Bella', species: 'dog' })).toEqual([]);
		expect(checkNote(note({ subjective: 'Dog, vomiting.' }), 'this dog has been vomiting', { name: 'Bella', species: 'CANINE' })).toEqual([]);
	});

	it('is quiet when no patient is selected, no species is on record, or none was said', () => {
		expect(checkNote(note(), 'this cat has been vomiting', null)).toEqual([]);
		expect(checkNote(note(), 'this cat has been vomiting', { name: 'Bella' })).toEqual([]);
		expect(checkNote(note(), 'has been vomiting', { name: 'Bella', species: 'canine' })).toEqual([]);
	});

	it('is quiet when both species were said (a dog that chased a cat)', () => {
		expect(checkNote(note(), 'this dog chased a cat and is now lame', { name: 'Bella', species: 'canine' })).toEqual([]);
	});
});

describe('checkNote: what it leaves alone', () => {
	it('never checks AIVA suggestions, which are not part of the record', () => {
		const n = { ...note({ plan: 'Meloxicam 0.1 mg/kg PO for 3 days.' }), aivaSuggestions: ['Frequency not stated (usually q24h).'] };
		expect(checkNote(n, 'meloxicam 0.1 mg per kilo by mouth for 3 days')).toEqual([]);
	});

	it('flags only owner privacy when repeating the vet’s words verbatim', () => {
		for (const c of CONSULTS) {
			const own = note({ subjective: c.transcript });
			expect(checkNote(own, c.transcript).map(f => f.kind), c.id).toEqual(c.id.startsWith('C10-') ? ['owner_identifier'] : []);
		}
	});
});
