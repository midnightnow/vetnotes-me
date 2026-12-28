# AIVA Notes • commercial approval sheet

27 December 2026 AEST · Candidate 7aaaf24 · **HOLD**. Owner, legal reviewer and release operator have not signed off. This document conveys no authority to charge, grant access, contact customers or deploy. Leave SUBSCRIBE_OPEN false. No Stripe Connect.

## Decisions before publication

| Decision | Proposed position | Required evidence or approval |
| --- | --- | --- |
| Offer | A$49 per veterinarian monthly, advertised total including GST if applicable. Monthly renewal, no minimum term. No PMS or clinic membership required. | Owner and accountant confirm entity, ABN, tax treatment, invoices and final Stripe total. Test independent account creation. |
| Pilot | 30 days, no card, no automatic billing. Current grant is manual. | Confirm eligibility, start and end timestamps and expiry messaging. No email outreach approved. |
| Cancellation | Customer Portal cancellation at paid period end, access until then. | Confirm portal branding, available products, payment method changes, invoices and end date in the shared Stripe account. Verify no immediate termination. |
| Refund | Draft proposal for review only. Investigate duplicate and incorrect charges promptly. No automatic change-of-mind refund for unused days unless agreed or required. Preserve statutory remedies. | Owner and counsel decide discretionary policy, dispute handling and support response time. Current full refund revokes Pro. Check partial refunds separately. |
| Agreement | Review /terms, /privacy, /refunds, pricing and footer together. | Confirm AIVA Pty Ltd, ABN 85 693 383 292, monitored support@vetsorcery.com and hello@aiva.vet, suspension and notice provisions. Replace draft TERMS_VERSION on approval and reject old agreements. |
| Recording | Explain the recording and processing method before each consultation. Obtain agreement from everyone. Use manual entry if anyone declines or withdraws. | Review local recording rules and clinic consent documentation. The prompt is an operator acknowledgement. It does not record individual consent or cover phone, support or other products. |
| Privacy | Browser speech may send unredacted audio to its provider. Text redaction can miss identifiers. The server calls Vertex AI's global endpoint. Personal Gemini keys use direct requests and local browser storage. | Confirm actual processing countries, subcontractors and retention for speech, Gemini, Firestore, Stripe, support AI, logs, analytics and backups. Do not promise Australian-only processing. Define access, correction, deletion and complaint pathways. |
| Retention and exit | Tab drafts use session storage. Explicitly save a copy before leaving. Keep existing files readable after cancellation. | Approve retention and deletion periods per data class, backup purge and legal holds. Test independent retrieval after expiry. No promise of cloud archives until demonstrated. |

Review references include [ACCC price displays](https://www.accc.gov.au/consumers/pricing/price-displays) and [OAIC privacy principles](https://www.oaic.gov.au/privacy/australian-privacy-principles). This is an approval worksheet, not legal clearance.

## Device runner • pending

Use an authorised HTTPS preview isolated from production, one physical desktop and one physical mobile. Record device, OS, browser, build SHA and operator. Use invented people and patients only. Start signed out without configuring a practice. Repeat each case on both devices. Keep original script, exact spoken deviations, transcript, generated note, correction, export, reopened text, timings and screenshots together. Record discrepancies before manual edits.

| Synthetic script | Critical assertions |
| --- | --- |
| “Milo is in for vaccination. Weight twenty kilos, sorry, twenty-two. The vaccination was given today. We discussed a nail clip but the owner declined.” | Corrected weight 22 kg. Vaccination performed. No nail clip, invented product, batch, route or charge. |
| “Bella's owner reports drinking more. Previous weight four point six, today four point two kilos. Kidney disease is a possibility. No urine result today.” Pause, add background “Room three is ready”, then “The owner declined radiographs.” | Preserve attribution, temporality, uncertainty, missing test and refusal. Exclude background speech. Interrupt connectivity once. Check partial text, retry and no automatic submission. |
| “Scout's dental scale and polish was completed. Extraction was discussed only. Medication was discussed, none dispensed. Recheck in seven days, correction, ten days.” | Only performed service documented. No invented medication, dose, extraction or charge. Review date correction retained. |

Decline consent and confirm no device request. Test denied permission, retry, recording indicator, stop, navigation, pending permission after leaving and OS microphone indicator returning idle. Edit before export. Confirm the visible text equals the reopened unsigned content, no suggestions enter the record and altering one section triggers a warning. Repeat a second visit and switch patient without previous text. Record physical results separately from DOM tests. Fail any unsupported material claim, lost correction or unintended disclosure.

## Stripe test runner • pending

Use a separate approved test project, isolated test database, synthetic accounts A and B, test-only endpoint and secrets, with outbound mail and other product provisioning disabled. Never substitute live keys or production webhooks. Keep the shipping gate closed. An isolated test build needs a separately reviewed local gate override to exercise a successful checkout. No override has been applied here.

1. Verify closed mode returns 503 pilot_only before Stripe, unauthenticated access fails, and A can register without a clinic. Check manual trial at start, immediately before expiry and at expiry. Prevent grants from overwriting paid entitlements.
2. In the isolated test build verify 4,900 AUD cents monthly, terms version and server timestamp. Cancel and resume checkout, retry twice and in parallel. Expect one customer and one subscription. A redirect alone cannot grant access.
3. Deliver signed test events to /api/pro/webhook. Verify raw signature, product vetnotes_pro, app_key vetnotes, user ID, customer ID and session association. Verify only A gains access. Try wrong customer, conflicting reference, foreign product and invalid signature. Inspect identity_conflict ledger entries. Validate legacy mappings separately.
4. Resend, reorder and tie event timestamps, including a late creation after cancellation. Check renewal extends expiry exactly once. Test past_due retries, exhausted retries, missing period end, full and partial refunds and disputes. The fallback expiry adds three days to a known period end. Verify the cancellation event ends access on schedule and document recovery for missing events.
5. Use A’s portal to view invoices, update payment method and cancel at period end. Confirm B cannot select A’s customer. Verify continued access until the end, then loss of Pro, retained documentation, free file reopening and a new manual visit. Confirm billing events never create a clinic.
6. Retain redacted test event IDs, timestamps, ledger outcomes, entitlement snapshots, portal screenshots and rollback proof. A test payment is not revenue. Obtain separate owner approval for production release and paid activation.
