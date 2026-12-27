import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

/**
 * Reconciled #22 SSR & navigation checks paired with `legal.pages.test.ts`
 * (which guards against promising undecided GST, refund-window, or governing-law terms).
 */
describe('legal pages SSR, metadata, and pricing links (#22 reconciled)', () => {
	const routes = ['terms', 'privacy', 'refunds'] as const;

	it('each legal route enables SSR and registers in pageMeta', () => {
		const meta = read('src/lib/seo/pageMeta.ts');
		for (const route of routes) {
			expect(read(`src/routes/${route}/+page.ts`), route).toContain('export const ssr = true');
			expect(meta, route).toContain(`'/${route}'`);
		}
	});

	it('privacy policy stays honest about redaction limitations and names', () => {
		const privacy = read('src/routes/privacy/+page.svelte');
		expect(privacy).toContain('may not catch everything');
		expect(privacy).toContain('Names are not masked');
		expect(privacy).toContain('Before cloud submission');
		expect(privacy).toContain('review your transcript');
		expect(privacy).toContain('restoring a browser tab');
		expect(privacy).toContain('outside Australia');
		expect(privacy).toContain('Browser microphone permission alone does not establish their consent');
	});

	it('pricing page links all three legal pages and keeps authenticated portal handling', () => {
		const pricing = read('src/routes/pricing/+page.svelte');
		expect(pricing).toContain('href="/terms"');
		expect(pricing).toContain('href="/privacy"');
		expect(pricing).toContain('href="/refunds"');
		expect(pricing).toContain('ManageSubscriptionButton');
		expect(pricing).toContain('SUBSCRIBE_OPEN');
	});
});
