<script lang="ts">
  import { currentUser, authLoading } from '$lib/stores/auth';
  import { signInWithGoogle } from '$lib/firebase';

  let signingIn = false;

  async function handleSignIn() {
    signingIn = true;
    await signInWithGoogle();
    signingIn = false;
  }
</script>

{#if $authLoading}
  <div class="min-h-screen flex items-center justify-center bg-gray-950">
    <div class="flex flex-col items-center gap-4">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      <p class="text-xs text-white/40 uppercase tracking-widest font-bold">Loading...</p>
    </div>
  </div>
{:else if !$currentUser}
  <div class="min-h-screen flex items-center justify-center bg-gray-950 px-4">
    <div class="w-full max-w-sm text-center space-y-8">
      <div class="space-y-4">
        <div class="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
          <span class="text-white text-2xl font-bold">AV</span>
        </div>
        <h1 class="text-2xl font-bold text-white tracking-tight">
          aiva<span class="text-blue-400">.vet</span> notes
        </h1>
        <p class="text-sm text-white/50 leading-relaxed">
          Open-source clinical documentation.<br/>
          Voice-to-SOAP in seconds.
        </p>
      </div>

      <button
        on:click={handleSignIn}
        disabled={signingIn}
        class="w-full flex items-center justify-center gap-3 px-6 py-3 bg-white hover:bg-gray-100 text-gray-900 font-semibold rounded-xl transition-all shadow-lg disabled:opacity-50"
      >
        <svg class="w-5 h-5" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        {signingIn ? 'Signing in...' : 'Sign in with Google'}
      </button>

      <p class="text-xs text-white/60">
        Sign in or create an account with email:
        <a href="/login" class="text-blue-400 font-semibold hover:underline">Sign in</a>
        &middot;
        <a href="/signup" class="text-blue-400 font-semibold hover:underline">Create account</a>
      </p>

      <p class="text-[10px] text-white/20 uppercase tracking-widest">
        Review drafts before saving or exporting
      </p>
    </div>
  </div>
{:else}
  <slot />
{/if}
