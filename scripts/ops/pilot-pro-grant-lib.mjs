// @ts-nocheck — plain Node ops helper, exercised by its vitest suite.
/**
 * Pure helpers for pilot-pro-grant.mjs (no network). Tested by
 * src/lib/server/pilot_pro_grant.test.ts.
 */
export const MAX_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseArgs(argv) {
	const out = { email: '', days: 30, apply: false, revoke: false };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--email') out.email = String(argv[++i] ?? '').trim().toLowerCase();
		else if (a === '--days') {
			const raw = String(argv[++i] ?? '');
			const n = Number(raw);
			if (!/^\d+$/.test(raw) || n < 1 || n > MAX_DAYS) {
				throw new Error(`--days must be a whole number from 1 to ${MAX_DAYS}`);
			}
			out.days = n;
		} else if (a === '--apply') out.apply = true;
		else if (a === '--revoke') out.revoke = true;
		else throw new Error(`Unknown argument: ${a}`);
	}
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) {
		throw new Error('--email <address> is required (the Google account the vet signs in with)');
	}
	return out;
}

/** Same field names `proGrantFields` writes; `expires_at` is what ends the pilot. */
export function pilotGrantFields({ email, days, now = Date.now() }) {
	return {
		active: true,
		plan: 'vetnotes_pro',
		source: 'pilot',
		email,
		expires_at: new Date(now + days * DAY_MS).toISOString()
	};
}

/**
 * What may this tool do to the entitlement that is there now?
 * A document carrying any Stripe id belongs to the webhook: never write it.
 */
export function decide(existing, { revoke }) {
	const stripeOwned =
		!!existing &&
		Boolean(existing.stripe_subscription_id || existing.stripe_customer_id || existing.stripe_session_id);
	if (stripeOwned) {
		return { ok: false, reason: 'This account has a Stripe-backed entitlement. Leave it to the webhook.' };
	}
	if (revoke) {
		if (!existing) return { ok: false, reason: 'No entitlement to revoke.' };
		if (existing.source !== 'pilot') {
			return { ok: false, reason: `Entitlement source is "${existing.source}", not a pilot grant.` };
		}
		return { ok: true, action: 'revoke' };
	}
	if (existing && existing.source && existing.source !== 'pilot') {
		return { ok: false, reason: `Entitlement source is "${existing.source}", not a pilot grant.` };
	}
	return { ok: true, action: 'grant' };
}
