import { emptyFacts, RECORD_FORMAT, RECORD_VERSION, type VetRecord } from './types';
import { noteDigest, recordDigest } from './verify';
import { validateRecord } from './validate';

/** Export only the displayed text. A portable draft never creates approved facts. */
export async function consultDraft(text: string, patient?: {
	name?: string; speciesOnRecord?: string; breed?: string;
} | null): Promise<VetRecord> {
	if (!text.trim()) throw new Error('Empty consultation');
	const created = new Date().toISOString();
	const record: VetRecord = {
		format: RECORD_FORMAT, version: RECORD_VERSION, id: crypto.randomUUID(),
		kind: 'history', created_at: created, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
		issuer: {
			clinic: { name: 'Clinic not recorded', phone: null, email: null, address: null },
			author: { name: null, role: null },
			software: { name: 'aiva.vet notes', version: null }
		},
		subject: {
			name: patient?.name || null, species: patient?.speciesOnRecord || null,
			breed: patient?.breed || null, sex: null, desexed: null, dob: null, colour: null
		},
		sources: [{ id: 's1', system: 'vetnotes', clinic: null, captured_at: created, method: 'export', reference: null }],
		notes: [{
			id: 'n1', source: 's1', date: null, author: null, signoff: 'unsigned',
			kind: 'consult', problem: null,
			sections: [{ heading: 'Unsigned consultation draft · requires veterinary review', text }]
		}],
		facts: emptyFacts(), attachments: [], omissions: []
	};
	record.notes[0].sha256 = await noteDigest(record.notes[0]);
	record.integrity = { algorithm: 'sha256', canonicalization: 'JCS', content_sha256: await recordDigest(record) };
	if (!validateRecord(record).ok) throw new Error('Invalid consultation export');
	return record;
}
