import { expect, it, vi } from 'vitest';
vi.mock('$lib/server/firebase-admin', () => ({ adminAuth: {}, adminDb: {}, FieldValue: {} }));
import { isLiveProGrant } from './pro_entitlement';
const now = Date.parse('2026-12-27T00:00:00Z');
it.each([undefined, null, '', 'invalid', new Date(now).toISOString(), {toMillis: () => now - 1}])('denies missing, invalid or elapsed pilot expiry %j', expires_at => {
 expect(isLiveProGrant({source:'pilot', active:true, expires_at},now)).toBe(false);
});
it('keeps valid pilot and non-expiring subscription grants distinct', () => {
 expect(isLiveProGrant({source:'pilot', active:true, expires_at:new Date(now+1).toISOString()},now)).toBe(true);
 expect(isLiveProGrant({source:'stripe', active:true, expires_at:null},now)).toBe(true);
});
