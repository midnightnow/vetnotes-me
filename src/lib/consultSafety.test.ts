import { describe, expect, it } from 'vitest';
import { CONSULTS } from './scribeEval/corpus';
import { ownerDetailsSent } from './scribeEval/score';
import { redactPII } from './utils/redactor';
import { buildSoapPrompt } from './soapPrompt';
import { checkNote } from './noteCheck';

describe('consultation privacy before SOAP generation', () => {
	it('removes known owner identifiers even if a caller supplies raw dictation', () => {
		const sample = CONSULTS.find(c => c.id.startsWith('C10-'))!;
		for (const text of [redactPII(sample.transcript), buildSoapPrompt(sample.transcript)]) {
			expect(ownerDetailsSent(sample, text)).toEqual([]);
			expect(text).toContain('1000 ml');
			expect(text).toContain('no pneumothorax');
		}
	});
	it('handles a labelled client, repeated passes and a multiword suburb', () => {
		const text = redactPII("Client: Anne-Marie O’Neill. 22 Grey Road, North Lakes QLD 4509. HR 100.");
		expect(text).not.toMatch(/Anne|Neill|North|Lakes|Grey|4509/i);
		expect(text).toContain('HR 100');
		expect(redactPII(text)).toBe(text);
	});
	it.each(['owner is very concerned.', 'owner declined radiographs', 'Owner: declined imaging.',
		'owner is not consenting.', 'client reports no vomiting', 'owner is giving tablets.'])('preserves %s', text => {
		expect(redactPII(text)).toBe(text);
	});
});

function kinds(subjective: string, said: string) {
	return checkNote({ subjective, objective: '', assessment: '', plan: '' }, said).map(f => f.kind);
}
describe('review flags for synthetic consultation failures', () => {
	it('checks age and breed separately even when the age number appears elsewhere', () => {
		const said = '10 year old female spayed cavalier king charles spaniel';
		expect(kinds('Recheck in 10 days', said)).toEqual(['age_missing', 'breed_missing']);
		expect(kinds('10yo FS CKCS', said)).toEqual([]);
	});
	it('allows common equivalent signalment', () => {
		expect(kinds('3 y/o DSH', '3-year-old domestic shorthair')).toEqual([]);
	});
	it('distinguishes a culture from susceptibility testing', () => {
		expect(kinds('Await culture and susceptibility results', 'culture sent')).toContain('test_not_said');
		expect(kinds('Await culture and susceptibility results', 'sent culture and sensitivity')).toEqual([]);
		expect(kinds('Urine culture pending. Skin sensitivity.', 'culture sent')).toEqual([]);
	});
	it('flags a labelled owner name without including it in the warning', () => {
		const flags = checkNote({ subjective: 'Owner: Alice Jones.', objective: '', assessment: '', plan: '' }, 'dog');
		expect(flags.map(f => f.kind)).toContain('owner_identifier');
		expect(JSON.stringify(flags)).not.toContain('Alice');
	});
});

import saved from './scribeEval/fixtures/319b745.json';
import { scoreNote } from './scribeEval/score';
it('reproduces each original score and detects all five known affected notes', () => {
	expect(saved.runs).toHaveLength(30);
	const flags: Record<string,string[]> = {};
	for (const sample of CONSULTS) {
		const runs = saved.runs.filter(r => r.consultId === sample.id);
		expect(runs.map(r=>r.run)).toEqual([1,2,3]);
		for (const r of runs) {
			expect(scoreNote(sample,r.note)).toEqual(r.score);
			const found = checkNote(r.note,sample.transcript);
			if(found.length) flags[sample.id.slice(0,3)+'/'+r.run] = found.map(f=>f.kind);
		}
	}
	expect(flags).toEqual({'C06/3':['test_not_said'],'C07/2':['age_missing','breed_missing'],
		'C07/3':['age_missing','breed_missing'],'C09/2':['route_or_frequency_not_said'],'C10/1':['owner_identifier']});
});
it('does not mistake a murmur grade for an IV route in either direction',()=>{
	expect(kinds('Grade IV/VI murmur','murmur grade four')).toEqual([]);
	expect(kinds('Fluid IV','Grade IV/VI murmur')).toContain('route_or_frequency_not_said');
});
