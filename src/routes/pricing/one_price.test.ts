import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Owner decision 2026-12-11: the scribe has ONE price, A$49 a month per vet, after a free 30-day
// pilot set up by hand. These read the source of the public pages so a second price, a "free in
// beta" plan or the old A$10 payment link cannot come back unnoticed.
const pricing = readFileSync('src/routes/pricing/+page.svelte', 'utf8');
const press = readFileSync('src/routes/press/+page.svelte', 'utf8');
const editor = readFileSync('src/lib/components/VetNotesEditor.svelte', 'utf8');
const readme = readFileSync('README.md', 'utf8');

describe('one scribe price: A$49 a month per vet', () => {
	it('the pricing page states the price, per vet, and the free 30-day pilot', () => {
		expect(pricing).toContain("price: 'A$49'");
		expect(pricing).toContain("period: 'a month per vet'");
		expect(pricing).toMatch(/free 30-day pilot/i);
		expect(pricing).toMatch(/No card/);
	});

	it('the pricing page shows exactly one dollar price', () => {
		const prices = pricing.match(/price: '[^']*\$[^']*'/g) ?? [];
		expect(prices).toEqual(["price: 'A$49'"]);
	});

	it('no page sells a cheaper plan or links to a Stripe payment link', () => {
		for (const text of [pricing, press, readme]) {
			expect(text).not.toMatch(/A\$10\b/);
			expect(text).not.toMatch(/VetNotes Basic/);
			expect(text).not.toMatch(/buy\.stripe\.com/);
		}
	});

	it('no page calls the scribe free, or free in beta', () => {
		for (const text of [pricing, press, readme]) {
			expect(text).not.toMatch(/free (while in|during) beta/i);
			expect(text).not.toMatch(/free tier/i);
			expect(text).not.toMatch(/free to use/i);
		}
		expect(pricing).not.toMatch(/price: 'Free'/);
	});

	it('the unpaid editor is described as keyword rules, never as AI', () => {
		expect(pricing).toMatch(/keyword rules, not AI/);
		expect(pricing).not.toMatch(/AI-assisted SOAP note editor/);
	});

	it('says that Subscribe charges at once, so nobody presses it expecting the free month', () => {
		expect(pricing).toMatch(/Subscribe charges A\$49 today/);
	});

	it('the upgrade button in the editor goes to this site\'s pricing page', () => {
		expect(editor).toContain('const UPGRADE_URL = "/pricing";');
		expect(editor).not.toMatch(/vetsorcery\.com\/pricing/);
	});
});
