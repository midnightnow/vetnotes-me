/**
 * aiva.vet notes Pro billing portal — where a subscriber cancels, changes card or
 * downloads invoices without a support ticket.
 *
 * Combines:
 * - `319b745`: server-verified `locals.user.uid` → `readProBillingState`,
 *   ignoring any caller-supplied customer/user id, `404 no_billing_account`,
 *   and `503 configured: false`.
 * - `#22`: open-redirect-safe `sanitizeReturnPath` and optional
 *   `STRIPE_PRO_PORTAL_CONFIGURATION_ID` scoping on the shared Stripe account.
 *
 * Required env: STRIPE_SECRET_KEY. Unset = 503 { configured: false }.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { adminDb } from '$lib/server/firebase-admin';
import { readProBillingState } from '$lib/server/pro_billing';
import { createStripePortalSession, sanitizeReturnPath } from '$lib/server/pro_portal';

export const POST: RequestHandler = async ({ request, locals, url }) => {
	if (!locals.user) throw error(401, 'Unauthorized');

	const secret = env.STRIPE_SECRET_KEY;
	if (!secret) {
		return json(
			{ success: false, configured: false, error: 'Subscription management is not yet configured.' },
			{ status: 503 }
		);
	}

	const { customerId } = await readProBillingState(adminDb, locals.user.uid);
	if (!customerId) {
		return json(
			{
				success: false,
				code: 'no_billing_account',
				error: 'There is no aiva.vet notes Pro billing account for this sign-in.'
			},
			{ status: 404 }
		);
	}

	const body = await request.json().catch(() => ({}));
	const returnPath = sanitizeReturnPath(body?.return_path, '/pricing');
	const returnUrl = `${url.origin}${returnPath}`;

	const result = await createStripePortalSession({
		secret,
		customerId,
		returnUrl,
		configurationId: env.STRIPE_PRO_PORTAL_CONFIGURATION_ID
	});

	if (!result.ok) {
		console.error('Pro portal: Stripe portal session creation failed', result.status, result.detail);
		throw error(502, 'Unable to open subscription management. Please try again.');
	}

	return json({ success: true, url: result.url, sessionId: result.sessionId });
};
