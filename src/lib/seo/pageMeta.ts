/**
 * Titles, descriptions and link tags for the public pages, added on the server.
 *
 * Why this exists: the root layout turns server rendering off, so the server
 * sends every page as the same empty shell and a `<svelte:head>` block only
 * takes effect after the scripts run. A search engine, a link preview or a
 * reader without scripts therefore saw no title, no description and no text.
 * `hooks.server.ts` passes every HTML response through `injectHead`.
 *
 * Wording rules: say only what the product does today. No time or money
 * saved, no customer counts. The pricing wording must agree with
 * `routes/pricing/+page.svelte` (pinned by `pageMeta.test.ts`).
 */

import { PRIVACY_APPROVED } from '$lib/constants/legal';

export const SITE_ORIGIN = 'https://vetnotes.me';

export interface PageMeta {
	title: string;
	description: string;
}

export const PRIVACY_META: PageMeta = {
	title: 'Privacy policy | VetNotes',
	description:
		'What VetNotes collects, where it goes, who can see it, how long it is kept, and how to ask for a copy, a correction or deletion.'
};

/** Pages a search engine should list. The sitemap is built from this. */
export const PUBLIC_PAGES: Record<string, PageMeta> = {
	'/': {
		title: 'VetNotes | Scribe for vets: a draft SOAP note from what you say',
		description:
			'VetNotes drafts a SOAP note from what you say in the consult. You check it and paste it into your own practice system. A$49 a month per vet, after a free 30-day pilot with no card.'
	},
	'/pricing': {
		title: 'Pricing | VetNotes',
		description:
			'The VetNotes scribe is A$49 a month per vet, after a free 30-day pilot with no card. CPD Academy cases are free. Practice-management plans are on vetsorcery.com.'
	},
	'/open': {
		title: 'Open a VetNotes file — free reader | VetNotes',
		description:
			'Open, check, print and copy a VetNotes referral or history file. Free, no account, and the file never leaves your computer.'
	},
	'/press': {
		title: 'Press & Media — VetNotes',
		description:
			'Press kit and media resources for VetNotes — the AI-powered veterinary clinical documentation tool. Voice-to-SOAP draft notes that the vet checks.'
	},
	// Listed only once the wording is approved. Until then it is noindex.
	...(PRIVACY_APPROVED ? { '/privacy': PRIVACY_META } : {})
};

/** Shown in the shell of the home page for readers and crawlers without scripts. */
const HOME_NOSCRIPT = `<noscript>
<div style="max-width:40rem;margin:3rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.5">
<h1>VetNotes: a scribe for vets</h1>
<p>VetNotes drafts a SOAP note from what you say in the consult. It is a draft: you check it, paste it into your own practice system and sign it there.</p>
<p>The scribe is A$49 a month per vet, after a free 30-day pilot with no card. See <a href="/pricing">pricing</a>, or <a href="/open">open a VetNotes file</a> with the free reader.</p>
<p>The editor needs JavaScript. Turn it on to use VetNotes.</p>
</div>
</noscript>`;

export function normalisePath(pathname: string): string {
	if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
	return pathname || '/';
}

function esc(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

/**
 * Tags for one path. A listed page gets a canonical link and share tags, plus
 * a title and description unless the page already rendered its own. Any other
 * path (sign-in, account pages, unknown addresses) is marked noindex and gets
 * a plain title so a browser tab is never blank.
 */
export function headTags(pathname: string, hasTitle: boolean): string {
	const path = normalisePath(pathname);
	const meta = PUBLIC_PAGES[path];
	if (!meta) {
		const tags = ['<meta name="robots" content="noindex">'];
		if (!hasTitle) tags.unshift('<title>VetNotes</title>');
		return tags.join('\n');
	}
	const url = SITE_ORIGIN + (path === '/' ? '/' : path);
	const tags: string[] = [];
	if (!hasTitle) {
		tags.push(`<title>${esc(meta.title)}</title>`);
		tags.push(`<meta name="description" content="${esc(meta.description)}">`);
	}
	tags.push(`<link rel="canonical" href="${url}">`);
	tags.push('<meta property="og:type" content="website">');
	tags.push('<meta property="og:site_name" content="VetNotes">');
	tags.push(`<meta property="og:title" content="${esc(meta.title)}">`);
	tags.push(`<meta property="og:description" content="${esc(meta.description)}">`);
	tags.push(`<meta property="og:url" content="${url}">`);
	tags.push('<meta name="twitter:card" content="summary">');
	return tags.join('\n');
}

/** Adds the tags to a full HTML document. Leaves anything else untouched. */
export function injectHead(html: string, pathname: string): string {
	if (!html.includes('</head>')) return html;
	const hasTitle = /<title[\s>]/i.test(html);
	let out = html.replace('</head>', `${headTags(pathname, hasTitle)}\n</head>`);
	if (normalisePath(pathname) === '/' && out.includes('</body>')) {
		out = out.replace('</body>', `${HOME_NOSCRIPT}\n</body>`);
	}
	return out;
}

export function sitemapXml(): string {
	const urls = Object.keys(PUBLIC_PAGES)
		.map((path) => `  <url><loc>${SITE_ORIGIN}${path === '/' ? '/' : path}</loc></url>`)
		.join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
