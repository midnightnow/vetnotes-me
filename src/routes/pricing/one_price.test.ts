import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAYING_PLANS } from '$lib/constants/plans';

// Owner decision 2026-12-11: the scribe has ONE price, A$49 a month per vet, after a free 30-day
// pilot set up by hand. These read the source of the public pages so a second price, a "free in
// beta" plan, the old A$10 payment link, a time-saving claim or a promise that names are hidden
// cannot come back unnoticed.
const pricing = readFileSync('src/routes/pricing/+page.svelte', 'utf8');
const press = readFileSync('src/routes/press/+page.svelte', 'utf8');
const editor = readFileSync('src/lib/components/VetNotesEditor.svelte', 'utf8');
const readme = readFileSync('README.md', 'utf8');

// The pricing page without its comments, so a comment cannot satisfy a check on what is shown.
// Only the <script> block has // comments; markup lines are left alone.
const scriptEnd = pricing.indexOf('</script>');
const shown = (pricing.slice(0, scriptEnd).replace(/^[ \t]*\/\/.*$/gm, '') + pricing.slice(scriptEnd))
	.replace(/<!--[\s\S]*?-->/g, '')
	.replace(/\/\*[\s\S]*?\*\//g, '');

const amounts = (text: string) => [...new Set(text.match(/(?:A\s*)?\$\s*\{?\s*\d+(?:[.,]\d+)*/g))].sort();

// The scribe card's markup: from the branch that renders it to the {:else} that starts the other cards.
const proCard = () => {
	const start = pricing.indexOf("{#if tier.cta.action === 'pro'}");
	const end = pricing.indexOf('{:else}\n            <a');
	expect(start).toBeGreaterThan(-1);
	expect(end).toBeGreaterThan(start);
	return pricing.slice(start, end);
};

describe('one scribe price: A$49 a month per vet', () => {
	it('the pricing page states the price, per vet, and the free 30-day pilot', () => {
		expect(shown).toContain("price: 'A$49'");
		expect(shown).toContain("period: 'a month per vet'");
		expect(shown).toMatch(/<h1[^>]*>The scribe: A\$49 a month per vet<\/h1>/);
		expect(shown).toMatch(/free 30-day pilot/i);
		expect(shown).toMatch(/No card/);
	});

	it('exactly three cards, and the scribe is the only aiva.vet notes plan', () => {
		expect([...shown.matchAll(/\bname: ['"]([^'"]+)['"]/g)].map((m) => m[1])).toEqual([
			'aiva.vet notes Pro',
			'CPD Academy',
			'VetSorcery Practice OS'
		]);
	});

	it('A$49 is the only amount, however it is written', () => {
		expect(amounts(shown)).toEqual(['A$49']);
		expect(shown).not.toMatch(/\bAUD\b|\bdollars?\b/i);
		expect(amounts(press)).toEqual(['A$49']);
		// The README also gives the practice system's prices.
		expect(amounts(readme)).toEqual(['A$100', 'A$199', 'A$49']);
	});

	it('nothing in the app sells Basic, links a Stripe payment link, or says free in beta', () => {
		const walk = (dir: string): string[] =>
			readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
				e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
			);
		const offenders = walk('src')
			.filter((f) => f.endsWith('.svelte'))
			.filter((f) =>
				/buy\.stripe\.com|(?:VetNotes|aiva\.vet notes) Basic|\$\s?10(?![\d,.]\d)\b|free (while in|during) beta/i.test(readFileSync(f, 'utf8'))
			);
		expect(offenders).toEqual([]);
		expect(readme).not.toMatch(/(?:VetNotes|aiva\.vet notes) Basic|buy\.stripe\.com/);
	});

	it('no free plan under another name', () => {
		for (const text of [shown, press, readme]) {
			expect(text).not.toMatch(/\bbeta\b/i);
			expect(text).not.toMatch(/free (tier|forever|plan|version|editor|scribe)|free to use|always free|price: ["']Free["']/i);
		}
	});

	it('the unpaid editor is described as keyword rules, never as AI', () => {
		expect(shown).toMatch(/keyword rules, not AI/);
		expect(shown).not.toMatch(/AI-assisted SOAP note editor/);
	});

	it('says that Subscribe charges at once, and ties that warning to the button', () => {
		expect(shown).toMatch(/Subscribe charges A\$49 today/);
		const card = proCard();
		expect(card).toContain('{tier.note}');
		expect(card).toContain('aria-describedby={tier.note ? `pro-charge-note-${i}` : undefined}');
		// The free pilot is offered before the button that charges.
		expect(card.indexOf('{tier.secondary.label}')).toBeGreaterThan(-1);
		expect(card.indexOf('{tier.secondary.label}')).toBeLessThan(card.indexOf('onclick={startProCheckout}'));
	});

	it('after paying, the page says so and does not offer Subscribe again', () => {
		expect(shown).toMatch(/paid = q\.get\('pro_paid'\) === '1'/);
		const card = proCard();
		expect(card.indexOf('{#if paid}')).toBeGreaterThan(-1);
		expect(card.indexOf('{#if paid}')).toBeLessThan(card.indexOf('onclick={startProCheckout}'));
		// The button sits in the else branch of that {#if paid} (now {:else if SUBSCRIBE_OPEN}), not after it.
		const between = card.slice(card.indexOf('{#if paid}'), card.indexOf('onclick={startProCheckout}'));
		expect(between).toContain('{:else if SUBSCRIBE_OPEN}');
		expect((between.match(/\{#if\b/g) ?? []).length - (between.match(/\{\/if\}/g) ?? []).length).toBe(1);
		// The paid flag is only a URL: the wording stays conditional and the flag leaves the address bar.
		expect(shown).toMatch(/If you have just paid/);
		expect(shown).toContain('window.history.replaceState');
	});

	it('the pilot is asked for by email, and the ticket form is nowhere on the page', () => {
		expect(shown).toMatch(/const PILOT_MAILTO =\s*`mailto:\$\{PILOT_EMAIL\}\?subject=/);
		expect(shown).toContain('href: PILOT_MAILTO');
		expect(shown).toContain('Email address you will sign in to aiva.vet notes with: \\r\\n');
		expect(shown).not.toMatch(/: \\n/);
		expect(shown).not.toMatch(/\/tickets/);
	});

	it('no time saving, no promise about names or data staying put', () => {
		for (const text of [shown, press]) {
			expect(text).not.toMatch(
				/\bsav(e|es|ed|ing)\b[^.]{0,40}\b(time|minutes?|hours?|typing)\b|\bcuts?\b[^.]{0,40}\b(time|typing|notes?)\b|\bfaster\b|\bhalf the\b|near-zero/i
			);
			expect(text).not.toMatch(/\bnever\s+leaves?\b/i);
		}
		expect(press).not.toMatch(/\b\d+\s*(?:(?:mins?|minutes?)\b(?!-)|%)/i);
		expect(press).not.toMatch(/\bnames?\b(?![^.]{0,20}\b(not|never)\b)[^.]{0,60}\b(removed|stripped|redacted|scrubbed|hidden)\b/i);
		expect(press).toMatch(/Names are not masked/);
	});

	it("the upgrade button in the editor goes to this site's pricing page", () => {
		expect(editor).toContain('const UPGRADE_URL = "/pricing";');
		expect(editor).not.toMatch(/vetsorcery\.com\/pricing/);
	});

	it('a vet already paying for Basic keeps access', () => {
		expect(PAYING_PLANS.has('vetnotes_basic')).toBe(true);
		expect(PAYING_PLANS.has('vetnotes')).toBe(true);
	});

	it('hides Subscribe until terms are approved: only the free pilot is offered', () => {
		expect(pricing).toMatch(/const SUBSCRIBE_OPEN = false;/);
		const card = proCard();
		expect(card).toMatch(/\{:else if SUBSCRIBE_OPEN\}/);
		expect(card.indexOf('{:else if SUBSCRIBE_OPEN}')).toBeLessThan(card.indexOf('onclick={startProCheckout}'));
	});
});
