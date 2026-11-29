import { describe, it, expect } from 'vitest';
import { redactPII } from './redactor';

/* A four-digit number in a consult is nearly always a dose, a volume, a weight
   or a year. The postcode rule used an optional lookahead, so it matched every
   one of them and the note went to the model as "[POSTCODE] ml". */
describe('redactPII keeps clinical numbers', () => {
	it.each([
		'Give 1000 ml Hartmanns over 4 hours',
		'Weight 2500 g, down from 2750 g',
		'Cephalexin 1000 mg twice daily',
		'Last vaccinated in 2024',
		'Platelets 1200, WBC 9800'
	])('%s', (line) => {
		expect(redactPII(line)).toBe(line);
	});

	it('still redacts a postcode written with its state, either order', () => {
		expect(redactPII('Owner lives in Edmonton QLD 4869')).toBe('Owner lives in Edmonton QLD [POSTCODE]');
		expect(redactPII('Cairns 4870 QLD')).toBe('Cairns [POSTCODE] QLD');
		expect(redactPII('4870, Qld')).toBe('[POSTCODE], Qld');
	});

	it('still redacts phone numbers and emails', () => {
		expect(redactPII('call 0412 345 678 or a@b.com')).toBe('call [PHONE] or [EMAIL]');
	});
});

describe('redactor stays loadable on older Safari', () => {
	it('uses no lookbehind and reports a clean type name', async () => {
		const { readFileSync } = await import('node:fs');
		expect(readFileSync('src/lib/utils/redactor.ts', 'utf8')).not.toMatch(/\(\?<[=!]/);
		const { detectPIITypes } = await import('./redactor');
		expect(detectPIITypes('Edmonton QLD 4869')).toContain('POSTCODE');
		expect(detectPIITypes('Edmonton QLD 4869').join()).not.toContain('$');
	});
});

/* Until the postcode rule was narrowed, "07 4033 2900" was hidden only by
   accident (two "postcodes"). Narrowing it exposed that no phone rule matched the
   usual way an Australian landline is written. */
describe('redactPII masks landlines in their usual written forms', () => {
	it.each([
		['Owner landline 07 4033 2900', 'Owner landline [PHONE]'],
		['ring (07) 4033 2900', 'ring [PHONE]'],
		['02 9876 5432', '[PHONE]'],
		['07-4033-2900', '[PHONE]'],
		['+61 7 4033 2900', '[PHONE]']
	])('%s', (line, want) => {
		expect(redactPII(line)).toBe(want);
	});
});

describe('redactPII state names are matched as written, not as words', () => {
	it('leaves "act" the verb and a lower-case "wa"/"sa" alone', () => {
		expect(redactPII('Did not act 2024 on the recheck')).toBe('Did not act 2024 on the recheck');
		expect(redactPII('gave 1000 sa')).toBe('gave 1000 sa');
	});
	it('still takes Qld / Vic / Tas / Nsw in title case', () => {
		expect(redactPII('Cairns Qld 4870')).toBe('Cairns Qld [POSTCODE]');
		expect(redactPII('3000 Vic')).toBe('[POSTCODE] Vic');
	});
});
