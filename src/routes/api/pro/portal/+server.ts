/**
 * aiva.vet notes Pro — Stripe Customer Portal launcher.
 *
 * Lets a vet who subscribed directly on aiva.vet notes cancel their
 * subscription, update their card, or download GST tax invoices/receipts
 * without emailing support.
 *
 * Required env:
 *   STRIPE_SECRET_KEY                  — secret key for the shared Stripe account
 * Optional env:
 *   STRIPE_PRO_PORTAL_CONFIGURATION_ID — Stripe Billing Portal configuration ID
 *                                        scoped to aiva.vet notes (recommended on
 *                                        the shared account so other products'
 *                                        portal settings are never shown).
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { getProBillingCustomerId } from '$lib/server/pro_entitlement';
import { createStripePortalSession, sanitizeReturnPath } from '$lib/server/pro_portal';

export const POST: RequestHandler = async ({ request, locals, url }) => {
	if (!locals.user) throw error(401, 'Unauthorized');

	const secret = env.STRIPE_SECRET_KEY;
	if (!secret) {
		return json(
			{ success: false, configured: false, error: 'Billing portal is not yet configured.' },
			{ status: 503 }
		);
	}

	const customerId = await getProBillingCustomerId(locals.user.uid);
	if (!customerId) {
		return json(
			{
				success: false,
				hasBillingAccount: false,
				error:
					'No direct aiva.vet notes subscription was found for this account. Free 30-day pilots end on their own with nothing charged; clinic plans are managed in VetSorcery.'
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
		console.error('Pro portal: Stripe session creation failed', result.status, result.detail);
		throw error(502, 'Unable to open billing portal. Please try again.');
	}

	return json({ success: true, url: result.url, sessionId: result.sessionId });
};
