// What the scribe editor and the support assistant say must match what the code does (2026-12-19).
// - The editor masks phones, emails and street addresses before text goes to the AI (redactPII
//   without `aggressive`). It does NOT mask names or suburbs, so nothing may say "PII redaction".
// - The send button only writes to VetSorcery. It is not a link to ezyVet or any other system.
// - Speech-to-text is the browser's service, so audio does leave the device in Chrome and Edge.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { redactPII } from '$lib/utils/redactor';

const editor = readFileSync('src/lib/components/VetNotesEditor.svelte', 'utf8');
const chat = readFileSync('src/lib/services/support-chat.ts', 'utf8');

describe('scribe editor labels', () => {
    it('does not claim PII redaction', () => {
        expect(editor).not.toMatch(/PII redaction/i);
    });
    it('says what is masked and that names are not', () => {
        expect(editor).toContain('Phones, emails, addresses masked');
        expect(editor).toMatch(/Names and suburbs are not masked/);
    });
    it('names VetSorcery on the send button, never "PIMS"', () => {
        expect(editor).not.toMatch(/Sync to PIMS|sync with PIMS/i);
        expect(editor).toContain('Send to VetSorcery');
    });
    it('no message shown to the vet mentions "PIMS"', () => {
        const literals = editor.match(/(["'`])(?:(?!\1).)*PIMS(?:(?!\1).)*\1/g) ?? [];
        expect(literals).toEqual([]);
        expect(editor).toContain('Sent to VetSorcery');
    });
});

describe('support assistant knowledge', () => {
    it('does not say names are scrubbed or that audio never leaves the device', () => {
        expect(chat).not.toMatch(/addresses, names before AI/i);
        expect(chat).not.toMatch(/never uploaded/i);
        expect(chat).not.toMatch(/Sync to PIMS/i);
    });
    it('says names are not masked', () => {
        expect(chat).toMatch(/Names and suburbs are not masked/);
    });
});

describe('the claim matches the code', () => {
    it('the editor call masks phone, email and address but leaves a name and suburb', () => {
        // One argument, so no `aggressive` option: names and suburbs are left in. (#17 renamed the
        // variable from rawTranscript to said; the call itself is what matters.)
        const calls = editor.match(/redactPII\([^)]*\)/g) ?? [];
        expect(calls).toEqual(['redactPII(said)']);
        const out = redactPII('Owner Jane Cooper of Edmonton, 12 Smith Street, 0412 345 678, jane@example.com');
        expect(out).toContain('[PHONE]');
        expect(out).toContain('[EMAIL]');
        expect(out).toContain('[ADDRESS]');
        expect(out).toContain('Jane Cooper');
        expect(out).toContain('Edmonton');
    });
});
