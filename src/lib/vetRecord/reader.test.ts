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
import { bodyDigest, noteDigest, recordDigest, verifyRecord } from './verify';
import { TEXT_CONTAINER_MESSAGE } from './read';
import type { VetRecord } from './types';
import { validateRecord as validateRecordC44ca14 } from './__old__/validate-c44ca14';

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

describe('1.1.0 note bodies (Task 10)', () => {
  // The exact string from plan Task 3 (core packages/functions/test/fixtures/vetRecord/goldenBody.ts).
  const GOLDEN_BODY =
    '@ 2026-11-28 09:40 Dr Mac\n#1 Vomiting\nHISTORY:\nV/D x2 days, eating ½ tab\nEXAM:\nBAR, T 38.6, Neut 12.1 x10⁹/L\n- V/D\nPLAN:\nPlan was discussed\n\n@ 2026-11-28 10:15 Dr Smith\n#1 Vomiting\nTREATMENT:\nmaropitant 1 mg/kg SC';
  const goldenText = fixture('golden-body-1.1.0.vet');
  const golden = () => JSON.parse(goldenText) as VetRecord;
  const hashes = JSON.parse(fixture('golden-body.json')) as { body_sha256: string; note_n2_sha256: string; content_sha256: string };

  /** The seal, in the order all three copies use: body_sha256, then note sha256, then content_sha256. */
  async function seal(record: VetRecord): Promise<VetRecord> {
    const notes = [];
    for (const n of record.notes) {
      const { sha256: _s, body_sha256: _b, ...rest } = n;
      const b = typeof rest.body === 'string' ? { body_sha256: await bodyDigest(rest.body) } : {};
      const withBody = { ...rest, ...b } as VetRecord['notes'][number];
      notes.push({ ...withBody, sha256: await noteDigest(withBody) });
    }
    const withNotes = { ...record, notes } as VetRecord;
    return { ...withNotes, integrity: { algorithm: 'sha256', canonicalization: 'JCS', content_sha256: await recordDigest(withNotes) } } as VetRecord;
  }

  it('golden 1.1.0 file opens, verifies and shows the body', async () => {
    const out = await readVetnotesFile(goldenText);
    expect(out.kind).toBe('record');
    if (out.kind !== 'record') return;
    expect(out.integrity).toEqual({ ok: true });
    expect(out.text).toContain(GOLDEN_BODY);
    expect(out.text).toContain('\nbody sha256 ' + hashes.body_sha256 + '\n' + GOLDEN_BODY + '\n');
  });

  it('WebCrypto seal gives the golden hashes', async () => {
    const { integrity: _i, ...rest } = golden();
    const unsealed = { ...rest, notes: golden().notes.map(({ sha256: _s, body_sha256: _b, ...n }) => n) } as VetRecord;
    const sealed = await seal(unsealed);
    expect(await bodyDigest(GOLDEN_BODY)).toBe('a10ede7176a262a4f5f62484a7e756ee17c0922b375d8cd61139b0d101d07eab');
    expect(sealed.notes[1]!.body_sha256).toBe(hashes.body_sha256);
    expect(sealed.notes[1]!.sha256).toBe(hashes.note_n2_sha256);
    expect(sealed.integrity!.content_sha256).toBe(hashes.content_sha256);
    expect(hashes).toEqual({
      body_sha256: 'a10ede7176a262a4f5f62484a7e756ee17c0922b375d8cd61139b0d101d07eab',
      note_n2_sha256: '75c719d57a1151afda5ee537874e94e37b0f48f1f8a1957fec3d4d8989c5f80e',
      content_sha256: '5dfa23fb6110a3259658fd616a53f0eb2e9d3d1c2fcbef3e17cae06314cbc70a',
    });
    expect(JSON.stringify(sealed, null, 2) + '\n').toBe(goldenText);
  });

  it('countersign is shown', async () => {
    const record = golden();
    record.notes[1]!.countersigns = [{ entry: 1, author: 'Dr Smith', by: 'Dr Mac' }];
    const out = await readVetnotesFile(JSON.stringify(await seal(record)));
    expect(out.kind).toBe('record');
    if (out.kind !== 'record') return;
    expect(out.integrity).toEqual({ ok: true });
    expect(out.text).toContain(GOLDEN_BODY + '\nEntry 2 (2026-11-28 10:15): entered by Dr Smith, countersigned by Dr Mac\n');
  });

  // Core rulings F1 and F4 changed what the input placer reads as a heading. The stored note
  // grammar did not change, so a file whose body holds such lines still opens word for word
  // (core packages/functions/test/vetRecordBody.test.ts pins the same lines).
  it('keeps stored lines the input rulings F1 and F4 re-read, word for word', async () => {
    const lines = ['Tx - maropitant 1 mg/kg', 'plan colon recheck 3 days', 'Diet:', 'Follow-up:', 'pe: NAD', 'diag: bloods'];
    const record = golden();
    const n2 = record.notes[1]!;
    const body = n2.body! + '\n' + lines.join('\n');
    n2.body = body;
    n2.sections = [{ heading: null, text: body }];
    const out = await readVetnotesFile(JSON.stringify(await seal(record)));
    expect(out.kind).toBe('record');
    if (out.kind !== 'record') return;
    expect(out.integrity).toEqual({ ok: true });
    expect(out.text).toContain('\n' + body + '\n');
  });

  it('changed body is caught', async () => {
    const record = golden();
    const n2 = record.notes[1]!;
    const body = n2.body!;
    n2.body = body.replace('T 38.6', 'T 38.7');
    n2.sections = [{ heading: null, text: n2.body }];
    expect(n2.body).not.toBe(body);
    n2.sha256 = await noteDigest(n2);
    record.integrity = { ...record.integrity!, content_sha256: await recordDigest(record) };
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind === 'record' && out.integrity).toEqual({ ok: false, reason: 'body_changed', noteIds: ['n2'] });
    expect(out.kind === 'record' && integrityMessage(out.integrity)).toEqual({ ok: false, text: "A note's text has changed since the file was made." });
  });

  it('text-first file is refused plainly', async () => {
    expect(await readVetnotesFile('DOTVET-NOTE 1\nEXAM:\nBAR')).toEqual({ kind: 'text_container', message: TEXT_CONTAINER_MESSAGE });
  });

  it('unknown version is refused', async () => {
    const record = golden();
    record.version = '1.2.0' as VetRecord['version'];
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind).toBe('invalid');
    expect(out.kind === 'invalid' && out.errors).toContain('version: must be one of 1.0.0, 1.1.0');
  });

  it('a 2.0.0 file is refused on its version', async () => {
    const record = golden();
    record.version = '2.0.0' as VetRecord['version'];
    const out = await readVetnotesFile(JSON.stringify(record));
    expect(out.kind).toBe('invalid');
    expect(out.kind === 'invalid' && out.errors).toContain('version: must be one of 1.0.0, 1.1.0');
  });

  // A 1.0.0 file has a readable version, so it is refused by the body rule, not a version error.
  it('a 1.0.0 file carrying a body is refused', async () => {
    const relabelled = golden();
    relabelled.version = '1.0.0';
    const out = await readVetnotesFile(JSON.stringify(relabelled));
    expect(out.kind).toBe('invalid');
    expect(out.kind === 'invalid' && out.errors).toContain('notes[1].body: only allowed in version 1.1.0');

    const frozen = JSON.parse(fixture('example-referral-1.0.0.vet'));
    frozen.notes[0] = { ...frozen.notes[0], body: GOLDEN_BODY };
    const out2 = await readVetnotesFile(JSON.stringify(frozen));
    expect(out2.kind).toBe('invalid');
    expect(out2.kind === 'invalid' && out2.errors).toContain('notes[0].body: only allowed in version 1.1.0');
  });

  it('the old reader refuses 1.1.0', () => {
    expect(validateRecordC44ca14(golden()).errors).toContain('version: must be "1.0.0"');
  });
});
