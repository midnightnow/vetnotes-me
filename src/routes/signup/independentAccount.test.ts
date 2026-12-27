import { existsSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAuthHref, safeRedirectPath } from '$lib/authRedirect';
import { SUBSCRIBE_OPEN } from '$lib/billing/availability';
import { CLOUD_SCRIBE_OPEN } from '$lib/scribeHold';

const addDocMock = vi.fn();
const collectionMock = vi.fn();
const docMock = vi.fn();
const getDocMock = vi.fn();
const mockAuth: { currentUser: { uid: string; displayName?: string; email?: string } | null } = {
  currentUser: null
};

vi.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => docMock(...args),
  getDoc: (...args: unknown[]) => getDocMock(...args),
  collection: (...args: unknown[]) => collectionMock(...args),
  addDoc: (...args: unknown[]) => addDocMock(...args),
  serverTimestamp: () => 'SERVER_TS'
}));

vi.mock('$lib/firebase', () => ({
  db: { __mock: 'db' },
  auth: mockAuth
}));

const read = (path: string) => readFileSync(path, 'utf8');

describe('independent account creation and auth entry points', () => {
  beforeEach(() => {
    addDocMock.mockReset();
    collectionMock.mockReset();
    docMock.mockReset();
    getDocMock.mockReset();
    mockAuth.currentUser = null;
  });

  it('keeps /signup unblocked by not redirecting back to /login', () => {
    expect(existsSync('src/routes/signup/+page.server.ts')).toBe(false);
    expect(existsSync('src/routes/signup/+page.svelte')).toBe(true);
  });

  it('sanitizes redirects, defaults to /, and blocks external or loop targets', () => {
    expect(safeRedirectPath(null)).toBe('/');
    expect(safeRedirectPath(undefined)).toBe('/');
    expect(safeRedirectPath('')).toBe('/');
    expect(safeRedirectPath('/cpd')).toBe('/cpd');
    expect(safeRedirectPath('/pricing?pro_paid=1')).toBe('/pricing?pro_paid=1');
    expect(safeRedirectPath('/cpd/cases/cardiology-1')).toBe('/cpd/cases/cardiology-1');
    expect(safeRedirectPath(encodeURIComponent('/pricing?pro_paid=1'))).toBe('/pricing?pro_paid=1');
    expect(safeRedirectPath('https://evil.test')).toBe('/');
    expect(safeRedirectPath('//evil.test')).toBe('/');
    expect(safeRedirectPath('/\\evil')).toBe('/');
    expect(safeRedirectPath('/login')).toBe('/');
    expect(safeRedirectPath('/login/')).toBe('/');
    expect(safeRedirectPath('/login?redirectTo=%2Fcpd')).toBe('/');
    expect(safeRedirectPath('/signup')).toBe('/');
    expect(safeRedirectPath('/signup/')).toBe('/');
    expect(safeRedirectPath('/signup?foo=bar')).toBe('/');
    expect(safeRedirectPath('%E0%A4%A')).toBe('/');
  });

  it('builds auth hrefs cleanly without redirectTo on / or auth pages', () => {
    expect(buildAuthHref('/login', '/')).toBe('/login');
    expect(buildAuthHref('/signup', '/')).toBe('/signup');
    expect(buildAuthHref('/login', null)).toBe('/login');
    expect(buildAuthHref('/signup', '/login')).toBe('/signup');
    expect(buildAuthHref('/login', '/signup?redirectTo=%2Fcpd')).toBe('/login');
    expect(buildAuthHref('/login', '/pricing')).toBe('/login?redirectTo=%2Fpricing');
    expect(buildAuthHref('/signup', '/cpd/cases/1')).toBe('/signup?redirectTo=%2Fcpd%2Fcases%2F1');
  });

  it('defaults signup and login to / with both email and Google auth', () => {
    const signup = read('src/routes/signup/+page.svelte');
    const login = read('src/routes/login/+page.svelte');

    expect(signup).toContain("let redirectTo = $state('/');");
    expect(signup).toContain('signUpWithEmail');
    expect(signup).toContain('handleGoogleSignUp');
    expect(signup).toContain('no clinic setup required');
    expect(signup).not.toContain("'/cpd'");

    expect(login).toContain("let redirectTo = $state('/');");
    expect(login).toContain('signInWithEmail');
    expect(login).toContain('handleGoogleSignIn');
    expect(login).not.toContain("'/cpd'");
  });

  it('offers both /login and /signup in AuthButton and removes misleading local-only copy in AuthGate', () => {
    const authButton = read('src/lib/components/AuthButton.svelte');
    expect(authButton).toContain('href={loginHref}');
    expect(authButton).toContain('href={signupHref}');
    expect(authButton).toContain('Sign in');
    expect(authButton).toContain('Create account');
    expect(authButton).not.toContain('Sign in with Google');

    const authGate = read('src/lib/components/AuthGate.svelte');
    expect(authGate).not.toContain('Your Data Stays Local');
    expect(authGate).toContain('Review drafts before saving or exporting');
    expect(authGate).toContain('href="/login"');
    expect(authGate).toContain('href="/signup"');
  });

  it('returns an honest message and skips users/{uid}/soap_notes when no clinic is linked', async () => {
    mockAuth.currentUser = {
      uid: 'solo-vet-1',
      displayName: 'Dr. Solo',
      email: 'solo@example.test'
    };
    docMock.mockReturnValue('users/solo-vet-1');
    getDocMock.mockResolvedValue({ exists: () => false });

    const { syncSOAPToVetSorcery } = await import('$lib/services/vetsorcery');
    const result = await syncSOAPToVetSorcery({
      subjective: 'Normal appetite',
      objective: 'BAR',
      assessment: 'Healthy',
      plan: 'Monitor'
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain('Use Copy Note or Export .vet');
    expect(addDocMock).not.toHaveBeenCalled();
    expect(collectionMock).not.toHaveBeenCalled();
  });

  it('returns an honest message on permission-denied without writing to personal records', async () => {
    mockAuth.currentUser = {
      uid: 'clinic-vet-denied',
      displayName: 'Dr. Clinic',
      email: 'vet@example.test'
    };
    docMock.mockReturnValue('users/clinic-vet-denied');
    getDocMock.mockResolvedValue({
      exists: () => true,
      data: () => ({ clinic_id: 'clinic-123', clinic_name: 'Test Clinic' })
    });
    collectionMock.mockReturnValue('clinic-ref');
    addDocMock.mockRejectedValue({ code: 'permission-denied', message: 'Denied' });

    const { syncSOAPToVetSorcery } = await import('$lib/services/vetsorcery');
    const result = await syncSOAPToVetSorcery({
      subjective: 'Normal appetite',
      objective: 'BAR',
      assessment: 'Healthy',
      plan: 'Monitor'
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain('Use Copy Note or Export .vet');
    expect(addDocMock).toHaveBeenCalledTimes(1);
  });

  it('keeps commercial, cloud scribe, and analytics holds intact', () => {
    expect(SUBSCRIBE_OPEN).toBe(false);
    expect(CLOUD_SCRIBE_OPEN).toBe(false);
    expect(read('src/lib/analytics/googleAnalytics.ts')).toContain('const ANALYTICS_APPROVED: boolean = false;');
  });
});
