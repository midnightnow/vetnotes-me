// @vitest-environment node
/**
 * Holds the privacy page to what the code does. If one of these fails because
 * the product changed, change the page as well as the test.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import Privacy from './+page.svelte';
import { OPERATOR_ABN, PRIVACY_APPROVED, PRIVACY_EMAIL } from '$lib/constants/legal';
import { PRIVACY_META, PUBLIC_PAGES, headTags } from '$lib/seo/pageMeta';
import { redactPII } from '$lib/utils/redactor';

const read = (path: string) => readFileSync(path, 'utf8');
const editor = read('src/lib/components/VetNotesEditor.svelte');
const sync = read('src/lib/services/vetsorcery.ts');

const body = () => render(Privacy).body;
const text = () =>
	body()
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/\s+/g, ' ')
		.replace(/ ([.,])/g, '$1');

describe('required contents (APP 1.4)', () => {
	it('names the operator and a contact address', () => {
		expect(text()).toContain(`ABN ${OPERATOR_ABN}`);
		expect(body()).toContain(`href="mailto:${PRIVACY_EMAIL}"`);
	});

	it('promises not to sell information or train AI on it, in the summary and the full text', () => {
		expect(text().split('We do not sell your information or train AI on it.')).toHaveLength(3);
	});

	it('covers purposes, access and correction, complaints, and overseas handling with countries', () => {
		const t = text();
		for (const part of ['Why we use this information', 'See, correct or delete', 'How we protect it', 'Decisions made by software', 'Complaints', 'oaic.gov.au', 'Indonesia', 'United States']) {
			expect(t).toContain(part);
		}
	});
});

describe('the page matches the code', () => {
	it('says names are not masked, and the editor does not mask them', () => {
		expect(text()).toMatch(/It does not mask the names of people, pets or clinics, or suburbs/);
		expect(editor).toContain('redactPII(said)');
		const masked = String(JSON.stringify(redactPII('Mrs Jane Citizen from Edmonton brought Bella in. Call 0412 345 678')));
		expect(masked).toContain('Citizen');
		expect(masked).toContain('Edmonton');
		expect(masked).not.toContain('0412 345 678');
	});

	it('says the saved transcript is unmasked, and the editor saves the raw one', () => {
		expect(text()).toContain('full transcript, without masking');
		expect(sync).toContain('rawTranscript: options.rawTranscript');
		expect(editor).toContain('rawTranscript: rawTranscript');
	});

	it('says we never receive audio, and no audio chunk is used after it is recorded', () => {
		expect(text()).toContain('This website never sends us the audio');
		expect(editor.match(/audioChunks/g)).toHaveLength(3);
	});

	it('says payments are not taken here, and Subscribe is closed', () => {
		expect(text()).toContain('VetNotes does not take payments on this site at present');
		expect(read('src/routes/pricing/+page.svelte')).toMatch(/SUBSCRIBE_OPEN[^=]*=\s*false/);
	});

	it('names the AI location as anywhere, and the server uses the global location', () => {
		expect(text()).toContain('Any country where Google runs the service');
		expect(read('src/lib/server/soap_structurer.ts')).toContain('/locations/global/');
	});

	it('makes no promise the code does not keep', () => {
		expect(text()).not.toMatch(/\bGDPR\b|\bHIPAA\b|fully compliant|stays in Australia|bank-grade|anonymous|we never share/i);
	});
});

describe('draft state', () => {
	it('shows the draft notice and stays out of search until approved', () => {
		const t = text();
		if (PRIVACY_APPROVED) {
			expect(t).not.toContain('Draft for review');
			expect(PUBLIC_PAGES['/privacy']).toEqual(PRIVACY_META);
		} else {
			expect(t).toContain('Draft for review');
			expect(headTags('/privacy', true)).toContain('noindex');
		}
	});

	it('uses one title and description', () => {
		const source = read('src/routes/privacy/+page.svelte');
		expect(source).toContain(`<title>${PRIVACY_META.title}</title>`);
		expect(source).toContain(PRIVACY_META.description);
	});

	it('is linked from every page', () => {
		expect(read('src/routes/+layout.svelte')).toContain('href="/privacy"');
	});
});
