/**
 * Stripe Customer Portal session helper for aiva.vet notes Pro.
 *
 * Uses the Stripe REST API directly (no `stripe` npm dependency), matching
 * `api/pro/checkout` and `stripe_webhook.ts`.
 *
 * Pure/injectable so unit tests can verify open-redirect protection,
 * missing-customer handling, optional portal configuration ID forwarding,
 * and Stripe error mapping without hitting the network.
 */

export const STRIPE_PORTAL_API = 'https://api.stripe.com/v1/billing_portal/sessions';

/** Allow only same-origin relative paths; reject protocol-relative `//evil.com`. */
export function sanitizeReturnPath(raw: unknown, fallback = '/pricing'): string {
	if (typeof raw !== 'string') return fallback;
	const trimmed = raw.trim();
	if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
	return trimmed;
}

export interface CreatePortalSessionInput {
	secret: string;
	customerId: string;
	returnUrl: string;
	configurationId?: string;
	fetchImpl?: typeof fetch;
}

export type CreatePortalSessionResult =
	| { ok: true; url: string; sessionId: string }
	| { ok: false; status: number; detail: string };

export async function createStripePortalSession({
	secret,
	customerId,
	returnUrl,
	configurationId,
	fetchImpl = fetch
}: CreatePortalSessionInput): Promise<CreatePortalSessionResult> {
	const form = new URLSearchParams();
	form.set('customer', customerId);
	form.set('return_url', returnUrl);
	if (configurationId && configurationId.trim()) {
		form.set('configuration', configurationId.trim());
	}

	const res = await fetchImpl(STRIPE_PORTAL_API, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${secret}`,
			'Content-Type': 'application/x-www-form-urlencoded'
		},
		body: form.toString()
	});

	if (!res.ok) {
		const detail = await res.text().catch(() => '');
		return { ok: false, status: res.status, detail };
	}

	const data = (await res.json()) as { id?: string; url?: string };
	if (!data?.url) {
		return { ok: false, status: 502, detail: 'Stripe portal response missing url' };
	}

	return { ok: true, url: data.url, sessionId: data.id ?? '' };
}
