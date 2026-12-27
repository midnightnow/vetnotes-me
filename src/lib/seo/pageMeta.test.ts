import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PUBLIC_PAGES, headTags, injectHead, sitemapXml, SITE_ORIGIN } from './pageMeta';

const SHELL = '<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body><div></div></body></html>';
const read = (path: string) => readFileSync(path, 'utf8');

describe('injectHead', () => {
	it('gives the empty home shell a title, description, canonical link and readable text', () => {
		const out = injectHead(SHELL, '/');
		expect(out).toContain(`<title>${PUBLIC_PAGES['/'].title}</title>`);
		expect(out).toContain('<meta name="description" content="aiva.vet notes drafts a SOAP note');
		expect(out).toContain('<link rel="canonical" href="https://vetnotes.me/">');
		expect(out).toMatch(/<noscript>[\s\S]*<h1>aiva\.vet notes: a scribe for vets<\/h1>[\s\S]*<\/noscript>\s*<\/body>/);
	});

	it('does not add a second title or description to a page that rendered its own', () => {
		const rendered = SHELL.replace('</head>', '<title>Pricing | aiva.vet notes</title><meta name="description" content="x"></head>');
		const out = injectHead(rendered, '/pricing');
		expect(out.match(/<title/g)).toHaveLength(1);
		expect(out.match(/name="description"/g)).toHaveLength(1);
		expect(out).toContain('<link rel="canonical" href="https://vetnotes.me/pricing">');
		expect(out).not.toContain('<noscript>');
	});

	it('treats a trailing slash as the same page', () => {
		expect(injectHead(SHELL, '/pricing/')).toContain('<link rel="canonical" href="https://vetnotes.me/pricing">');
	});

	it('marks sign-in, account and unknown addresses noindex, with no canonical link', () => {
		for (const path of ['/login', '/signup', '/tickets', '/cpd/anything', '/no-such-page']) {
			const out = injectHead(SHELL, path);
			expect(out, path).toContain('<meta name="robots" content="noindex">');
			expect(out, path).not.toContain('rel="canonical"');
			expect(out, path).toContain('<title>aiva.vet notes</title>');
		}
	});

	it('leaves a response that is not a full page alone', () => {
		expect(injectHead('<div>later chunk</div>', '/')).toBe('<div>later chunk</div>');
	});

	it('escapes quotes and angle brackets in the tag text', () => {
		expect(headTags('/press', false)).toContain('<title>Press &amp; Media — aiva.vet notes</title>');
	});
});

describe('page wording', () => {
	it('makes no time, money or customer-count claim', () => {
		for (const [path, meta] of Object.entries(PUBLIC_PAGES)) {
			const text = `${meta.title} ${meta.description}`;
			expect(text, path).not.toMatch(/\bsav(e|es|ed|ing)\b|\bhours?\b|\bminutes?\b|trusted by|\d+\s*%|\bclinics use\b/i);
		}
	});

	it('uses the same pricing, reader, press and legal descriptions as the pages themselves', () => {
		const sources: Record<string, string> = {
			'/pricing': 'src/routes/pricing/+page.svelte',
			'/open': 'src/routes/open/+page.svelte',
			'/press': 'src/routes/press/+page.svelte',
			'/terms': 'src/routes/terms/+page.svelte',
			'/privacy': 'src/routes/privacy/+page.svelte',
			'/refunds': 'src/routes/refunds/+page.svelte'
		};
		for (const [path, file] of Object.entries(sources)) {
			const page = read(file);
			expect(page, file).toContain(PUBLIC_PAGES[path].description);
			expect(page, file).toContain(`<title>${PUBLIC_PAGES[path].title}</title>`);
		}
	});

	it('states the one scribe price on the home page', () => {
		expect(PUBLIC_PAGES['/'].description).toContain('A$49 a month per vet');
		expect(PUBLIC_PAGES['/'].description).toContain('free 30-day pilot');
	});
});

describe('wiring', () => {
	it('lists every public page in the sitemap, and nothing else', () => {
		const locs = [...sitemapXml().matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
		expect(locs).toEqual([
			`${SITE_ORIGIN}/`,
			`${SITE_ORIGIN}/pricing`,
			`${SITE_ORIGIN}/open`,
			`${SITE_ORIGIN}/press`,
			`${SITE_ORIGIN}/terms`,
			`${SITE_ORIGIN}/privacy`,
			`${SITE_ORIGIN}/refunds`
		]);
	});

	it('names the sitemap in robots.txt', () => {
		expect(read('static/robots.txt')).toContain('Sitemap: https://vetnotes.me/sitemap.xml');
	});

	it('passes every page response through injectHead in the server hook', () => {
		const hook = read('src/hooks.server.ts');
		expect(hook).toContain('transformPageChunk');
		expect(hook).not.toMatch(/resolve\(event\)/);
	});

	it('does not let the editor replace the home page title after load', () => {
		expect(read('src/lib/components/VetNotesEditor.svelte')).not.toMatch(/<title>[^<]*<\/title>/);
	});

	it('renders the text pages on the server', () => {
		for (const route of ['pricing', 'press', 'open', 'terms', 'privacy', 'refunds']) {
			expect(read(`src/routes/${route}/+page.ts`), route).toMatch(/export const ssr = true;/);
		}
	});
});
