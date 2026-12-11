import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Owner decision 2026-12-11: the scribe has ONE price, A$49 a month per vet, after a free 30-day
// pilot set up by hand. These read the source of the public pages so a second price, a "free in
// beta" plan or the old A$10 payment link cannot come back unnoticed.
const pricing = readFileSync('src/routes/pricing/+page.svelte', 'utf8');
// The same file without its // comments, so a comment cannot satisfy a check on what is shown.
const shown = pricing.replace(/^\s*\/\/.*$/gm, '');
const press = readFileSync('src/routes/press/+page.svelte', 'utf8');
const editor = readFileSync('src/lib/components/VetNotesEditor.svelte', 'utf8');
const readme = readFileSync('README.md', 'utf8');

describe('one scribe price: A$49 a month per vet', () => {
	it('the pricing page states the price, per vet, and the free 30-day pilot', () => {
		expect(shown).toContain("price: 'A$49'");
		expect(shown).toContain("period: 'a month per vet'");
		expect(shown).toMatch(/free 30-day pilot/i);
		expect(shown).toMatch(/No card/);
	});

	it('A$49 is the only dollar amount anywhere on the pricing page', () => {
		expect([...new Set(shown.match(/A?\$\d+(?:\.\d+)?/g))]).toEqual(['A$49']);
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
		expect(shown).toMatch(/keyword rules, not AI/);
		expect(shown).not.toMatch(/AI-assisted SOAP note editor/);
	});

	it('says that Subscribe charges at once, and ties that warning to the button', () => {
		expect(shown).toMatch(/Subscribe charges A\$49 today/);
		const card = pricing.slice(pricing.indexOf("{#if tier.cta.action === 'pro'}"), pricing.indexOf('{:else}'));
		expect(card).toContain('{tier.note}');
		expect(card).toContain("aria-describedby={tier.note ? 'pro-charge-note' : undefined}");
		// The free pilot is offered before the button that charges.
		expect(card.indexOf('{tier.secondary.label}')).toBeGreaterThan(-1);
		expect(card.indexOf('{tier.secondary.label}')).toBeLessThan(card.indexOf('onclick={startProCheckout}'));
	});

	it('the pilot is asked for by email, not through the ticket form the database refuses', () => {
		expect(shown).toContain('href: PILOT_MAILTO');
		expect(shown).not.toMatch(/href="\/tickets"|href: '\/tickets'/);
	});

	it('no time-saving claim and no promise that names are hidden', () => {
		expect(press).not.toMatch(/8 minutes|near-zero/i);
		expect(press).not.toMatch(/never\s+leaves the device/i);
		expect(press).toMatch(/Names are not masked/);
	});

	it('the upgrade button in the editor goes to this site\'s pricing page', () => {
		expect(editor).toContain('const UPGRADE_URL = "/pricing";');
		expect(editor).not.toMatch(/vetsorcery\.com\/pricing/);
	});
});
