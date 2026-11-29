#!/usr/bin/env node
/**
 * Give a pilot vet VetNotes Pro for a fixed number of days, without Stripe.
 *
 * Why: on the free tier the editor structures a note with local keyword rules.
 * Cloud structuring (`/api/soap/structure`) needs `hasProEntitlement`, and until
 * now the only writer of `vetnotes_pro_entitlements/{uid}` was the Stripe webhook.
 * A free in-person pilot needs Pro for 30 days and then to stop on its own.
 *
 * The grant ends by itself: `hasProEntitlement` refuses a document whose
 * `expires_at` is in the past. Stripe-backed documents are never written.
 *
 * Dry run by default. Writes PRODUCTION (project `vetsorcery`) only with --apply.
 *
 *   export GOOGLE_TOKEN=$(gcloud auth print-access-token)
 *   node scripts/ops/pilot-pro-grant.mjs --email vet@clinic.example            # dry run
 *   node scripts/ops/pilot-pro-grant.mjs --email vet@clinic.example --apply    # 30 days
 *   node scripts/ops/pilot-pro-grant.mjs --email vet@clinic.example --days 14 --apply
 *   node scripts/ops/pilot-pro-grant.mjs --email vet@clinic.example --revoke --apply
 *
 * The vet must have signed in at vetnotes.me once, so the account exists.
 */
import { parseArgs, pilotGrantFields, decide } from './pilot-pro-grant-lib.mjs';

const PROJECT = 'vetsorcery';
const COLLECTION = 'vetnotes_pro_entitlements';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

function fail(msg) {
	console.error(msg);
	process.exit(1);
}

let args;
try {
	args = parseArgs(process.argv.slice(2));
} catch (e) {
	fail(e.message);
}
const TOKEN = process.env.GOOGLE_TOKEN;
if (!TOKEN) fail('Set GOOGLE_TOKEN=$(gcloud auth print-access-token)');
const headers = {
	Authorization: `Bearer ${TOKEN}`,
	'Content-Type': 'application/json',
	'x-goog-user-project': PROJECT
};

async function uidForEmail(email) {
	const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ email: [email] })
	});
	if (!r.ok) fail(`Account lookup failed (${r.status}): ${await r.text()}`);
	const users = (await r.json()).users || [];
	if (users.length === 0) fail(`No account for ${email}. Ask the vet to sign in at vetnotes.me first.`);
	if (users.length > 1) fail(`More than one account matches ${email}; not guessing.`);
	return users[0].localId;
}

function decode(fields = {}) {
	const out = {};
	for (const [k, v] of Object.entries(fields)) {
		out[k] = v.stringValue ?? v.booleanValue ?? v.timestampValue ?? v.integerValue ?? null;
	}
	return out;
}

async function readEntitlement(uid) {
	const r = await fetch(`${FS}/${COLLECTION}/${uid}`, { headers });
	if (r.status === 404) return null;
	if (!r.ok) fail(`Entitlement read failed (${r.status}): ${await r.text()}`);
	return decode((await r.json()).fields);
}

function encode(obj) {
	const fields = {};
	for (const [k, v] of Object.entries(obj)) {
		if (typeof v === 'boolean') fields[k] = { booleanValue: v };
		else if (v && typeof v === 'object' && v.timestamp) fields[k] = { timestampValue: v.timestamp };
		else fields[k] = { stringValue: String(v) };
	}
	return fields;
}

async function writeEntitlement(uid, obj) {
	const mask = Object.keys(obj)
		.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
		.join('&');
	const r = await fetch(`${FS}/${COLLECTION}/${uid}?${mask}`, {
		method: 'PATCH',
		headers,
		body: JSON.stringify({ fields: encode(obj) })
	});
	if (!r.ok) fail(`Write failed (${r.status}): ${await r.text()}`);
}

const uid = await uidForEmail(args.email);
const existing = await readEntitlement(uid);
const verdict = decide(existing, args);
console.log(`Account: ${args.email} (uid ${uid})`);
console.log(`Current entitlement: ${existing ? JSON.stringify(existing) : 'none'}`);
if (!verdict.ok) fail(`Refused: ${verdict.reason}`);

const nowIso = new Date().toISOString();
const write =
	verdict.action === 'revoke'
		? { active: false, revoked_reason: 'pilot_ended', revoked_at: { timestamp: nowIso } }
		: { ...pilotGrantFields({ email: args.email, days: args.days }), granted_at: { timestamp: nowIso } };

console.log(`${verdict.action === 'revoke' ? 'Revoke' : `Grant ${args.days} days`}:`, JSON.stringify(write));
if (!args.apply) {
	console.log('Dry run. Nothing written. Re-run with --apply to write to production.');
	process.exit(0);
}
await writeEntitlement(uid, write);
const after = await readEntitlement(uid);
console.log(`Written. Entitlement now: ${JSON.stringify(after)}`);
if (verdict.action === 'grant') {
	console.log('Ask the vet to reload vetnotes.me. Pro stops by itself at expires_at.');
}
