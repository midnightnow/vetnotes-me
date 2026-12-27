import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PUBLIC_PAGES, headTags, sitemapXml, SITE_ORIGIN } from '$lib/seo/pageMeta';

const read = (path: string) => readFileSync(path, 'utf8');

const LEGAL_ROUTES = [
	{ route: 'terms', path: '/terms', mustContain: ['AIVA Pty Ltd', '85 693 383 292', 'Australian Consumer Law', 'hello@aiva.vet', 'draft'] },
	{ route: 'privacy', path: '/privacy', mustContain: ['AIVA Pty Ltd', '85 693 383 292', 'Privacy Act 1988', 'Australian Privacy Principles', 'hello@aiva.vet'] },
	{ route: 'refunds', path: '/refunds', mustContain: ['AIVA Pty Ltd', '85 693 383 292', 'Australian Consumer Law', 'A$49', 'hello@aiva.vet'] }
] as const;

describe('aiva.vet notes legal pages (/terms, /privacy, /refunds)', () => {
	it('every legal route renders on the server (ssr = true) so browsers and crawlers receive real HTML', () => {
		for (const { route } of LEGAL_ROUTES) {
			expect(read(`src/routes/${route}/+page.ts`), route).toMatch(/export const ssr = true;/);
		}
	});

	it('every legal page has matching PUBLIC_PAGES title/description, canonical head tags, and sitemap entry', () => {
		const xml = sitemapXml();
		for (const { route, path } of LEGAL_ROUTES) {
			const meta = PUBLIC_PAGES[path];
			expect(meta, `PUBLIC_PAGES[${path}]`).toBeDefined();
			const src = read(`src/routes/${route}/+page.svelte`);
			expect(src, `${route} title`).toContain(`<title>${meta.title}</title>`);
			expect(src, `${route} description`).toContain(meta.description);
			expect(headTags(path, false)).toContain(`<link rel="canonical" href="${SITE_ORIGIN}${path}">`);
			expect(xml).toContain(`<loc>${SITE_ORIGIN}${path}</loc>`);
		}
	});

	it('includes accurate Australian legal identity, honest privacy scope, and zero unproven claims', () => {
		for (const { route, mustContain } of LEGAL_ROUTES) {
			const src = read(`src/routes/${route}/+page.svelte`);
			for (const needle of mustContain) {
				expect(src, `${route} missing "${needle}"`).toContain(needle);
			}
			// Never claim HIPAA compliance, SOC 2 certification, MFA, or unproven savings/traction
			expect(src, `${route} HIPAA overclaim`).not.toMatch(/HIPAA[- ]compliant/i);
			expect(src, `${route} SOC 2 overclaim`).not.toMatch(/aiva\.vet notes is SOC\s*2|AIVA Pty Ltd is SOC\s*2|SOC\s*2 certified/i);
			expect(src, `${route} MFA overclaim`).not.toMatch(/multi-factor authentication/i);
			expect(src, `${route} savings/traction claim`).not.toMatch(/\bsav(e|es|ed|ing)\b|\btrusted by\b|\bclinics use\b/i);
		}
	});

	it('links /terms, /privacy and /refunds from /pricing while keeping SUBSCRIBE_OPEN = false until owner sign-off', () => {
		const pricing = read('src/routes/pricing/+page.svelte');
		expect(pricing).toContain('href="/terms"');
		expect(pricing).toContain('href="/privacy"');
		expect(pricing).toContain('href="/refunds"');
		expect(pricing).toMatch(/const SUBSCRIBE_OPEN = false;/);
	});
});
