import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Owner decision 2026-12-20: the scribe is shown to people as "aiva.vet notes". Another company
// (vetnotes.com) sells a vet scribe called VetNotes, so the old name must not come back on screen.
// Identifiers, URLs, stored values and comments keep the old spelling; so does VetNotes CPD.

/** Every page, plus the non-page files whose text reaches a person. */
const walk = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
	);
const SOURCES = walk('src').filter((f) => /\.(svelte|ts|html)$/.test(f) && !/\.(test|spec)\.ts$/.test(f));

/** Copied byte for byte from the core repo, so the wording is changed there, not here. */
const VENDORED = /^src\/lib\/vetRecord\/(canonical|render|types|validate)\.ts$/;

/** Not decided: the CPD product and its certificates. */
const CERTIFICATE = 'src/routes/cpd/certificate/[attendanceId]/+page.svelte';

/** Exact text that may keep the old name, and only in the file named. */
const ALLOWED: Record<string, string[]> = {
	// Stored or typed data values, not shown as the product name.
	'src/lib/types.ts': ['origin: "VetNotes" | "Aiva"'],
	'src/lib/types/vet-format.ts': ['origin: "VetNotes" | "Aiva"'],
	'src/lib/services/vetsorcery.ts': ["user.displayName || 'VetNotes User'"],
	'src/routes/patient/[slug]/+page.ts': ["'Aiva' : 'VetNotes'", "clientApp: 'VetNotes Web'", "console.warn('[VetNotes]"],
	'src/routes/patient/[slug]/+page.svelte': ["'Aiva' : 'VetNotes'", "clientApp: 'VetNotes Web'", "console.warn('[VetNotes]"],
	// The assistant is told the old name once, so it understands a vet who uses it.
	'src/lib/services/support-chat.ts': ['The app was earlier called VetNotes.']
};

const withoutComments = (text: string) =>
	text
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/(^|[\s{])\/\*[\s\S]*?\*\//g, '$1') // not the "/*" in accept="image/*"
		.replace(/(^|\s)\/\/.*$/gm, '$1'); // not the "//" in a URL

const CPD = /VetNotes(?:\s|<[^>]*>)*(?:CPD|Academy)/g;

// "VetNotesEditor" and "VETNOTES_PRO_PRICE_ID" are identifiers: \b does not match inside them.
const OLD_NAME = /\b(?:VetNotes|VETNOTES|Vetnotes|[Vv]et Notes|AIVA Notes)\b|(?<!aiva)(?<!aiva<span class="text-blue-400">)\.vet(?:<\/span>)? notes\b|\.VET NOTES\b/g;

/** The old address as readable text. Full URLs, quoted hostnames and the real reader address may stay. */
const OLD_ADDRESS = /(?<!\/\/|www\.|\w)(?!vetnotes\.me')vetnotes\.me(?!\/open\b)/g;

function oldNames(file: string, source: string): string[] {
	let text = withoutComments(source).replace(CPD, '');
	for (const allowed of ALLOWED[file] ?? []) text = text.replace(allowed, '');
	return [...text.matchAll(OLD_NAME)].map((m) => `${file}: ${text.slice(Math.max(0, m.index - 30), m.index + 30).trim()}`);
}

const read = (file: string) => readFileSync(file, 'utf8');

describe('the product is shown as "aiva.vet notes"', () => {
	it('no page, component, message or prompt shows the old name', () => {
		const offenders = SOURCES.filter((f) => !VENDORED.test(f) && f !== CERTIFICATE).flatMap((f) => oldNames(f, read(f)));
		expect(offenders).toEqual([]);
	});

	it('the README, the app metadata and the cloud function prompts do not use the old name', () => {
		expect(['README.md', 'metadata.json', 'functions/index.js'].flatMap((f) => oldNames(f, read(f)))).toEqual([]);
	});

	it('no page or message shows the old address as text, apart from the file reader', () => {
		const offenders = [...SOURCES, 'functions/index.js']
			.filter((f) => f !== CERTIFICATE)
			.flatMap((f) => (withoutComments(read(f)).match(OLD_ADDRESS) ?? []).map((m) => `${f}: ${m}`));
		expect(offenders).toEqual([]);
		expect(read('src/lib/components/VetNotesEditor.svelte').match(/A\$49 a month per vet \(aiva\.vet\/notes\)/g)).toHaveLength(2);
	});

	it('every main surface names the product, in lower case', () => {
		const LOGO = 'aiva<span class="text-blue-400">.vet</span> notes';
		const surfaces: Record<string, string> = {
			'src/lib/components/AuthGate.svelte': LOGO,
			'src/lib/components/GlobalNav.svelte': LOGO,
			'src/lib/components/VetNotesEditor.svelte': LOGO,
			'src/lib/components/SupportChat.svelte': "I'm the aiva.vet notes support assistant",
			'functions/index.js': 'support assistant for aiva.vet notes',
			'metadata.json': '"name": "aiva.vet notes"',
			'src/lib/services/support-chat.ts': 'You are the support assistant for aiva.vet notes',
			'src/lib/seo/pageMeta.ts': 'content="aiva.vet notes"',
			'src/lib/vetRecord/reader.ts': 'made by VetSorcery or aiva.vet notes.',
			'src/routes/api/pro/checkout/+server.ts': 'aiva.vet notes Pro checkout',
			'src/routes/api/soap/structure/+server.ts': 'part of aiva.vet notes Pro.',
			'src/routes/login/+page.svelte': '<title>Login | aiva.vet notes</title>',
			'src/routes/signup/+page.svelte': '<title>Create Account | aiva.vet notes</title>',
			'src/routes/pricing/+page.svelte': "name: 'aiva.vet notes Pro'",
			'src/routes/open/+page.svelte': 'free reader | aiva.vet notes</title>',
			'src/routes/patient/[slug]/+page.svelte': '>aiva.vet notes</h1>',
			'src/routes/press/+page.svelte': '>About aiva.vet notes</h2>'
		};
		for (const [file, text] of Object.entries(surfaces)) expect(read(file), file).toContain(text);
		for (const file of SOURCES) expect(read(file), file).not.toMatch(/A(?:iva|IVA)\.vet notes|aiva\.(?:vet Notes|VET)/);
	});

	it('the assistant knows the old name and the unrelated company', () => {
		const prompt = read('src/lib/services/support-chat.ts');
		expect(prompt).toContain('The app was earlier called VetNotes.');
		expect(prompt).toContain('not connected with the company at vetnotes.com');
	});

	it('the check itself sees the old name, and lets CPD, URLs, identifiers and comments through', () => {
		for (const bad of ['<h1>VetNotes</h1>', 'VetNotes<span class="text-blue-400">.me</span>', 'Ask AIVA Notes', 'Vet Notes Pro', 'the .vet notes app', '<input accept="image/*"> VetNotes /* x */']) {
			expect(oldNames('x', bad), bad).toHaveLength(1);
		}
		for (const good of ['VetNotes <span>CPD</span>', 'VetNotes Academy', 'https://vetnotes.me/open', '<VetNotesEditor />', 'env.VETNOTES_PRO_PRICE_ID', '// VetNotes', '/* VetNotes */', '<!-- VetNotes -->', 'aiva.vet notes', 'aiva<span class="text-blue-400">.vet</span> notes']) {
			expect(oldNames('x', good), good).toEqual([]);
		}
	});
});
