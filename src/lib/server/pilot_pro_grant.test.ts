import { describe, it, expect } from 'vitest';
// @ts-expect-error plain .mjs ops helper, no types
import { parseArgs, pilotGrantFields, decide, MAX_DAYS } from '../../../scripts/ops/pilot-pro-grant-lib.mjs';

const NOW = Date.parse('2026-11-29T00:00:00Z');

describe('parseArgs', () => {
	it('defaults to a 30-day dry run', () => {
		expect(parseArgs(['--email', 'Vet@Example.com'])).toEqual({
			email: 'vet@example.com',
			days: 30,
			apply: false,
			revoke: false
		});
	});

	it('reads --days, --apply and --revoke', () => {
		expect(parseArgs(['--email', 'a@b.co', '--days', '14', '--apply'])).toMatchObject({ days: 14, apply: true });
		expect(parseArgs(['--email', 'a@b.co', '--revoke'])).toMatchObject({ revoke: true });
	});

	it('refuses a missing or malformed email', () => {
		expect(() => parseArgs([])).toThrow(/--email/);
		expect(() => parseArgs(['--email', 'not-an-email'])).toThrow(/--email/);
	});

	it('refuses days outside 1..MAX_DAYS and non-integers', () => {
		for (const bad of ['0', '-3', String(MAX_DAYS + 1), '2.5', 'abc']) {
			expect(() => parseArgs(['--email', 'a@b.co', '--days', bad]), bad).toThrow(/--days/);
		}
	});

	it('refuses an unknown flag instead of ignoring it', () => {
		expect(() => parseArgs(['--email', 'a@b.co', '--aply'])).toThrow(/Unknown/);
	});
});

describe('pilotGrantFields', () => {
	it('writes the shape hasProEntitlement reads, with an ISO expiry', () => {
		const f = pilotGrantFields({ email: 'a@b.co', days: 30, now: NOW });
		expect(f).toEqual({
			active: true,
			plan: 'vetnotes_pro',
			source: 'pilot',
			email: 'a@b.co',
			expires_at: '2026-12-29T00:00:00.000Z'
		});
		expect(Date.parse(f.expires_at)).toBeGreaterThan(NOW);
	});
});

describe('decide', () => {
	it('grants when there is no entitlement yet', () => {
		expect(decide(null, { revoke: false })).toEqual({ ok: true, action: 'grant' });
	});

	it('extends an existing pilot grant', () => {
		expect(decide({ active: true, source: 'pilot' }, { revoke: false })).toEqual({ ok: true, action: 'grant' });
	});

	it('never touches a Stripe-backed entitlement', () => {
		const paid = { active: true, source: 'stripe_checkout', stripe_subscription_id: 'sub_1' };
		expect(decide(paid, { revoke: false }).ok).toBe(false);
		expect(decide(paid, { revoke: true }).ok).toBe(false);
		// A cancelled subscriber keeps their Stripe ids; still not ours to overwrite.
		expect(decide({ active: false, stripe_customer_id: 'cus_1' }, { revoke: false }).ok).toBe(false);
	});

	it('revokes only a pilot grant', () => {
		expect(decide({ active: true, source: 'pilot' }, { revoke: true })).toEqual({ ok: true, action: 'revoke' });
		expect(decide(null, { revoke: true }).ok).toBe(false);
		expect(decide({ active: true, source: 'manual' }, { revoke: true }).ok).toBe(false);
	});
});

describe('pricing page wording', () => {
	it('does not promise a sync to other practice systems (the only target is VetSorcery)', async () => {
		const { readFileSync } = await import('node:fs');
		const page = readFileSync('src/routes/pricing/+page.svelte', 'utf8');
		expect(page).not.toMatch(/sync notes to your practice system/i);
		expect(page).toContain('Send notes to VetSorcery');
	});
});
