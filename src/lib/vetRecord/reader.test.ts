// @vitest-environment node
/**
 * The free reader against core's own example file (fixtures/, copied from
 * vetsorcery packages/functions/test/fixtures/vetRecord/). This is the parity
 * check for the vendored library: the browser verifier must accept what core
 * sealed, and the readable text must match what core renders, byte for byte.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { integrityMessage, readVetnotesFile } from './reader';
import { renderRecordText } from './render';
import { noteDigest, recordDigest, verifyRecord } from './verify';
import type { VetRecord } from './types';

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');
const exampleVet = fixture('example-referral.vet');
const exampleTxt = fixture('example-referral.txt');

describe('parity with core', () => {
  it("verifies core's sealed example and renders exactly core's readable text", async () => {
    const out = await readVetnotesFile(exampleVet);
    expect(out.kind).toBe('record');
    if (out.kind !== 'record') return;
    expect(out.integrity).toEqual({ ok: true });
    expect(out.text).toBe(exampleTxt);
  });

  it('still verifies when the file is re-indented or its keys reordered', async () => {
    const record = JSON.parse(exampleVet) as VetRecord;
    const reversed = Object.fromEntries(Object.entries(record).reverse());
    expect(await verifyRecord(JSON.parse(JSON.stringify(reversed)))).toEqual({ ok: true });
  });
});

describe('who signed a note', () => {
  const textFor = async (signer?: string) => {
    const record = JSON.parse(exampleVet);
    record.notes[0].signoff = 'signed';
    if (signer) record.notes[0].signer = signer;
    const out = await readVetnotesFile(JSON.stringify(record));
    if (out.kind !== 'record') throw new Error(`refused: ${JSON.stringify(out)}`);
    return out.text;
  };

  it('never calls a clinic owner with no verified vet registration the vet', async () => {
    const text = await textFor('clinic_owner_unverified');
    expect(text).toContain('signed off by the clinic owner (no verified vet registration on file)');
    expect(text).not.toContain('signed off by the vet');
  });

  it('says a vet signed only when the file says so', async () => {
    expect(await textFor('vet')).toContain('signed off by the vet');
  });

  // Files issued before this field existed could have been signed by that same owner.
  it('claims nothing about a signer the file does not name', async () => {
    const text = await textFor();
    expect(text).toContain("signed off (signer's role not recorded)");
    expect(text).not.toContain('signed off by the vet');
  });

  it('refuses a signer the format does not define', async () => {
    const record = JSON.parse(exampleVet);
    record.notes[0].signoff = 'signed';
    record.notes[0].signer = 'specialist';
    expect(await readVetnotesFile(JSON.stringify(record))).toEqual({ kind: 'invalid', errors: ['notes[0].signer: must be one of vet, clinic_owner_unverified'] });
  });

  it('refuses a signer on a note that is not signed', async () => {
    const record = JSON.parse(exampleVet);
    expect(record.notes[0].signoff).toBe('finalised');
    record.notes[0].signer = 'vet';
    expect(await readVetnotesFile(JSON.stringify(record))).toEqual({ kind: 'invalid', errors: ['notes[0].signer: only a signed note names its signer'] });
  });

  it('the seal covers the signer: a sealed file verifies, and changing who signed is caught', async () => {
    const record = JSON.parse(exampleVet) as VetRecord;
    record.notes[0]!.signoff = 'signed';
    record.notes[0]!.signer = 'clinic_owner_unverified';
    record.notes[0]!.sha256 = await noteDigest(record.notes[0]!);
    record.integrity!.content_sha256 = await recordDigest(record);
    const sealed = await readVetnotesFile(JSON.stringify(record));
    expect(sealed.kind === 'record' && sealed.integrity).toEqual({ ok: true });

    record.notes[0]!.signer = 'vet';
    const altered = await readVetnotesFile(JSON.stringify(record));
    expect(altered.kind === 'record' && altered.integrity).toEqual({ ok: false, reason: 'note_changed', noteIds: ['n1'] });
  });
});

describe('readVetnotesFile', () => {
  it('names the altered note when one character of it changed', async () => {
    const record = JSON.parse(exampleVet) as VetRecord;
    record.notes[0]!.sections[1]!.text = record.notes[0]!.sections[1]!.text.replace('4/5', '3/5');
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind === 'record' && out.integrity).toEqual({ ok: false, reason: 'note_changed', noteIds: ['n1'] });
    expect(out.kind === 'record' && integrityMessage(out.integrity).text).toMatch(/one note was altered/);
  });

  it('catches a changed medication dose outside the notes', async () => {
    const record = JSON.parse(exampleVet) as VetRecord;
    record.facts.medications[0]!.dose = '21 mL (1 mg/kg)';
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind === 'record' && out.integrity).toEqual({ ok: false, reason: 'record_changed' });
  });

  it('shows an unsealed record but says it cannot be checked', async () => {
    const { integrity: _i, ...unsealed } = JSON.parse(exampleVet) as VetRecord;
    const out = await readVetnotesFile(JSON.stringify(unsealed));
    expect(out.kind).toBe('record');
    expect(out.kind === 'record' && integrityMessage(out.integrity)).toEqual({ ok: false, text: expect.stringMatching(/no integrity seal/) });
  });

  it('refuses to show a record that breaks the format, listing why', async () => {
    const record = JSON.parse(exampleVet) as VetRecord;
    record.notes[0]!.author = 'someone@example.test';
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out).toEqual({ kind: 'invalid', errors: ['notes[0].author: must be a name, not an email address'] });
  });

  it('reports a garbled file as invalid instead of throwing (null list items, missing author, impossible date)', async () => {
    const record = JSON.parse(exampleVet);
    record.notes.push(null);
    delete record.issuer.author;
    record.subject.dob = '2026-02-30';
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind).toBe('invalid');
    expect(out.kind === 'invalid' && out.errors).toEqual(expect.arrayContaining([
      'issuer.author: required (its name may be null)',
      'subject.dob: must be YYYY-MM-DD or null',
      'notes[1]: must be an object',
    ]));
  });

  it("shows a note that says \"verified: no\" in ordinary prose, and refuses a reformatted scribe stamp", async () => {
    const withNote = (text: string) => {
      const record = JSON.parse(exampleVet);
      record.notes[0].sections[0].text = text;
      return readVetnotesFile(JSON.stringify(record));
    };
    expect((await withNote('Microchip verified: no chip found on scan.')).kind).toBe('record');
    for (const stamped of ['⚠️ VERIFIED: No\nAssessment: otitis', '**VERIFIED: No**', 'VERIFIED: No Gastritis likely']) {
      expect((await withNote(stamped)).kind).toBe('invalid');
    }
  });

  it('a huge file of blank lines cannot hang the reader', async () => {
    const record = JSON.parse(exampleVet);
    // Each newline is two bytes in JSON: this stays under the 5 MB limit, so the check really runs.
    record.notes[0].sections[0].text = '\n'.repeat(2_400_000) + 'x';
    const started = Date.now();
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(Date.now() - started).toBeLessThan(2000);
    expect(out.kind).toBe('record');
  });

  it("recognises VetNotes' older SOAP export and explains it cannot be checked", async () => {
    const old = { version: '1.1', type: 'soap_note', id: 'vet_1', source: 'vetnotes', patient: { id: 'x', species: 'canine' }, data: { subjective: 's' } };
    const out = await readVetnotesFile(JSON.stringify(old));
    expect(out.kind).toBe('legacy');
  });

  it('says plainly when the file is not a VetNotes file', async () => {
    expect((await readVetnotesFile('not json')).kind).toBe('unreadable');
    expect((await readVetnotesFile('[1,2]')).kind).toBe('unreadable');
    expect((await readVetnotesFile('{"hello":"world"}')).kind).toBe('unreadable');
  });

  it('refuses an oversized file without parsing it', async () => {
    const out = await readVetnotesFile('x'.repeat(5 * 1024 * 1024 + 1));
    expect(out).toEqual({ kind: 'unreadable', message: expect.stringMatching(/too large/) });
  });
});

describe('vendored from core (Task 9)', () => {
  const CORE_DIR = process.env.CORE_DIR;
  if (!CORE_DIR) console.warn('vendored files match core: skipped, CORE_DIR is not set');

  it.skipIf(!CORE_DIR)('vendored files match core', () => {
    expect(() =>
      execFileSync('node', ['scripts/check-vetrecord-vendored.mjs'], {
        env: { ...process.env, CORE_DIR },
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('renders a scheduled medication badge like core', () => {
    const record = JSON.parse(exampleVet);
    record.facts.medications[0].register_tier = 'S8';
    const text = renderRecordText(record as VetRecord);
    expect(text).toContain('[S8]');
    expect(text).toBe(fixture('example-referral-s8.txt'));
  });

  it("frozen 1.0.0 file renders to core's text", () => {
    const record = JSON.parse(fixture('example-referral-1.0.0.vet')) as VetRecord;
    expect(renderRecordText(record)).toBe(fixture('example-referral-1.0.0.txt'));
  });
});
