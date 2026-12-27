import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

describe('legal pages (/terms, /privacy, /refunds)', () => {
	const pages = [
		{ route: 'terms', heading: 'Terms of Service' },
		{ route: 'privacy', heading: 'Privacy Policy' },
		{ route: 'refunds', heading: 'Refund Policy' }
	];

	it('each legal page identifies AIVA Pty Ltd (ABN 85 693 383 292) and hello@aiva.vet', () => {
		for (const { route, heading } of pages) {
			const src = read(`src/routes/${route}/+page.svelte`);
			expect(src, route).toContain(`<h1 class="text-3xl font-extrabold text-slate-900">${heading}</h1>`);
			expect(src, route).toContain('AIVA Pty Ltd');
			expect(src, route).toContain('ABN 85 693 383 292');
			expect(src, route).toContain('hello@aiva.vet');
			expect(src, route).toContain('href="/pricing"');
		}
	});

	it('privacy policy stays honest about pattern masking and names', () => {
		const privacy = read('src/routes/privacy/+page.svelte');
		expect(privacy).toContain('Names are not masked');
		expect(privacy).toContain('Privacy Act 1988');
	});

	it('terms and refunds reference Australian Consumer Law and A$49 pricing', () => {
		const terms = read('src/routes/terms/+page.svelte');
		const refunds = read('src/routes/refunds/+page.svelte');
		expect(terms).toContain('Australian Consumer Law');
		expect(terms).toContain('A$49 a month');
		expect(refunds).toContain('Australian Consumer Law');
		expect(refunds).toContain('A$49 a month');
		expect(refunds).toContain('14 days');
	});

	it('pricing page links all three legal pages and wires the billing portal', () => {
		const pricing = read('src/routes/pricing/+page.svelte');
		expect(pricing).toContain('href="/terms"');
		expect(pricing).toContain('href="/privacy"');
		expect(pricing).toContain('href="/refunds"');
		expect(pricing).toContain("fetch('/api/pro/portal'");
		expect(pricing).toContain("fetch('/api/pro/status'");
	});
});
