/**
 * Auth Store for VetNotes.me
 * Svelte writable store that tracks Firebase auth state.
 * Resolves clinic context from VetSorcery on sign-in.
 */
import { writable, derived, get } from 'svelte/store';
import {
    onIdTokenChanged,
    signInWithPopup,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    getIdToken,
    signOut as firebaseSignOut,
    type User
} from 'firebase/auth';
import { auth, googleProvider } from '$lib/firebase';
import { resolveClinicContext, clearClinicContext, type ClinicContext } from '$lib/services/vetsorcery';

// Core auth state
export const user = writable<User | null>(null);
export const currentUser = user; // Alias for compatibility
export const loading = writable<boolean>(true);
export const authLoading = loading; // Alias for compatibility
export const isAuthenticated = derived(user, ($user) => !!$user);

// Clinic context (resolved after sign-in)
export const clinicContext = writable<ClinicContext | null>(null);
export const hasClinic = derived(clinicContext, ($ctx) => !!$ctx);
export const isPro = derived(clinicContext, ($ctx) => 
    $ctx?.tier === 'pro' || $ctx?.tier === 'enterprise' || $ctx?.tier === 'starter'
);

// Serialize cookie changes so a slower response cannot overwrite a newer session.
let writes = Promise.resolve();
let generation = 0;
let signingIn = false;
let unsubscribe: (() => void) | null = null;

export function syncSessionCookie(currentUser: User | null): Promise<void> {
    const request = writes.then(async () => {
        const token = currentUser ? await getIdToken(currentUser) : null;
        const response = await fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        if (!response.ok || (await response.json())?.status !== (currentUser ? 'ok' : 'cleared')) {
            throw new Error('Session rejected');
        }
    });
    // Keep the queue usable after rejection. The caller still receives the failure.
    writes = request.catch(() => {});
    return request;
}

function clearIdentity() {
    user.set(null);
    clinicContext.set(null);
    clearClinicContext();
}

async function establish(next: User | null) {
    const id = ++generation;
    const renewing = !!next && next.uid === get(user)?.uid && !signingIn;
    if (!renewing) clearIdentity();
    try {
        await syncSessionCookie(next);
    } catch {
        if (id === generation) {
            // A transient background refresh failure must not eject an existing user.
            if (!renewing) clearIdentity();
            loading.set(false);
        }
        throw new Error('Could not establish a server session. Please sign in again.');
    }
    if (id !== generation) throw new Error('Session changed. Please sign in again.');
    user.set(next);
    loading.set(false);
    if (next) {
        // A standalone account does not require a clinic to sign in.
        void resolveClinicContext().then(ctx => {
            if (id === generation) clinicContext.set(ctx);
        }).catch(() => { if (id === generation) clinicContext.set(null); });
    }
}

export function initAuth() {
    if (unsubscribe) return;
    unsubscribe = onIdTokenChanged(auth, next => {
        // The explicit form action owns the initial session, including profile setup.
        if (!signingIn) return establish(next).catch(() => {});
    });
}

async function authenticate(action: () => Promise<User>): Promise<User> {
    if (signingIn) throw new Error('A sign-in is already in progress.');
    signingIn = true;
    try {
        const next = await action();
        try {
            await establish(next);
        } catch (error) {
            // Do not leave client-side Firebase access behind a failed form.
            if (auth.currentUser?.uid === next.uid) await firebaseSignOut(auth);
            throw error;
        }
        return next;
    } finally {
        signingIn = false;
    }
}

export function signInWithGoogle(): Promise<User> {
    return authenticate(async () => (await signInWithPopup(auth, googleProvider)).user);
}

export function signUpWithEmail(email: string, password: string, name?: string): Promise<User> {
    return authenticate(async () => {
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        if (name?.trim()) await updateProfile(user, { displayName: name.trim() });
        return user;
    });
}

export function signInWithEmail(email: string, password: string): Promise<User> {
    return authenticate(async () => (await signInWithEmailAndPassword(auth, email, password)).user);
}

export async function signOut(): Promise<void> {
    clearIdentity();
    await firebaseSignOut(auth);
}

export function destroyAuth() {
    generation++;
    unsubscribe?.();
    unsubscribe = null;
}
