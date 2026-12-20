/** Facts shared by the privacy page, the footer and the sitemap. */

/** The operator, as shown on aiva.vet/terms, vetsorcery.com/terms and aiva.help/privacy. */
export const OPERATOR_NAME = 'AIVA Pty Ltd';
export const OPERATOR_ABN = '85 693 383 292';

/** The address the pricing page already uses for the free pilot. */
export const PRIVACY_EMAIL = 'hello@aiva.vet';

/** The date shown on the page. Change it whenever the wording changes. */
export const PRIVACY_UPDATED = '20 December 2026';

/**
 * False until the owner and a lawyer have approved the wording. While false the
 * page shows a draft notice, is marked noindex and is left out of the sitemap.
 */
export const PRIVACY_APPROVED: boolean = false;
