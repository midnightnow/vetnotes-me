import { describe, it, expect, vi } from 'vitest';
import {
	createStripePortalSession,
	sanitizeReturnPath,
	STRIPE_PORTAL_API
} from './pro_portal';

describe('sanitizeReturnPath', () => {
	it('allows relative same-origin paths', () => {
		expect(sanitizeReturnPath('/pricing')).toBe('/pricing');
		expect(sanitizeReturnPath('/pricing?tab=billing')).toBe('/pricing?tab=billing');
		expect(sanitizeReturnPath('  /  ')).toBe('/');
	});

	it('rejects protocol-relative and absolute URLs', () => {
		expect(sanitizeReturnPath('//evil.example/phish')).toBe('/pricing');
		expect(sanitizeReturnPath('https://evil.example')).toBe('/pricing');
		expect(sanitizeReturnPath('javascript:alert(1)')).toBe('/pricing');
		expect(sanitizeReturnPath('')).toBe('/pricing');
		expect(sanitizeReturnPath(null)).toBe('/pricing');
	});
});

describe('createStripePortalSession', () => {
	it('posts customer and return_url to Stripe billing_portal/sessions', async () => {
		const fetchMock = vi.fn(async () =>
			new Response(JSON.stringify({ id: 'bps_123', url: 'https://billing.stripe.com/p/session/bps_123' }), {
				status: 200
			})
		) as unknown as typeof fetch;

		const res = await createStripePortalSession({
			secret: 'sk_test_123',
			customerId: 'cus_abc',
			returnUrl: 'https://vetnotes.me/pricing',
			fetchImpl: fetchMock
		});

		expect(res).toEqual({
			ok: true,
			url: 'https://billing.stripe.com/p/session/bps_123',
			sessionId: 'bps_123'
		});
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [endpoint, init] = (fetchMock as ReturnType<typeof vi.fn>).mock.calls[0];
		expect(endpoint).toBe(STRIPE_PORTAL_API);
		expect(init.method).toBe('POST');
		expect(init.headers.Authorization).toBe('Bearer sk_test_123');
		const params = new URLSearchParams(init.body);
		expect(params.get('customer')).toBe('cus_abc');
		expect(params.get('return_url')).toBe('https://vetnotes.me/pricing');
		expect(params.get('configuration')).toBeNull();
	});

	it('forwards optional portal configuration ID when provided', async () => {
		const fetchMock = vi.fn(async () =>
			new Response(JSON.stringify({ id: 'bps_456', url: 'https://billing.stripe.com/p/session/bps_456' }), {
				status: 200
			})
		) as unknown as typeof fetch;

		const res = await createStripePortalSession({
			secret: 'sk_test_123',
			customerId: 'cus_abc',
			returnUrl: 'https://vetnotes.me/pricing',
			configurationId: 'bpc_vetnotes_1',
			fetchImpl: fetchMock
		});

		expect(res.ok).toBe(true);
		const [, init] = (fetchMock as ReturnType<typeof vi.fn>).mock.calls[0];
		const params = new URLSearchParams(init.body);
		expect(params.get('configuration')).toBe('bpc_vetnotes_1');
	});

	it('returns ok: false with status and detail on Stripe API error', async () => {
		const fetchMock = vi.fn(async () => new Response('No portal configuration', { status: 400 })) as unknown as typeof fetch;

		const res = await createStripePortalSession({
			secret: 'sk_test_123',
			customerId: 'cus_abc',
			returnUrl: 'https://vetnotes.me/pricing',
			fetchImpl: fetchMock
		});

		expect(res).toEqual({ ok: false, status: 400, detail: 'No portal configuration' });
	});

	it('returns ok: false when Stripe response omits url', async () => {
		const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'bps_empty' }), { status: 200 })) as unknown as typeof fetch;

		const res = await createStripePortalSession({
			secret: 'sk_test_123',
			customerId: 'cus_abc',
			returnUrl: 'https://vetnotes.me/pricing',
			fetchImpl: fetchMock
		});

		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.status).toBe(502);
	});
});
