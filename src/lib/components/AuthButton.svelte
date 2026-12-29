<script lang="ts">
    import { page } from '$app/stores';
    import { user, loading, signOut } from '$lib/stores/auth';
    import { buildAuthHref } from '$lib/authRedirect';

    async function handleSignOut() {
        await signOut();
    }

    $: currentHref = $page?.url ? $page.url.pathname + $page.url.search : '/';
    $: loginHref = buildAuthHref('/login', currentHref);
    $: signupHref = buildAuthHref('/signup', currentHref);
</script>

{#if $loading}
    <div class="w-8 h-8 rounded-full bg-white/5 animate-pulse"></div>
{:else if $user}
    <div class="flex items-center space-x-3">
        <div class="flex items-center space-x-2 bg-white/5 border border-white/10 rounded-full px-3 py-1.5">
            {#if $user.photoURL}
                <img
                    src={$user.photoURL}
                    alt={$user.displayName || 'User'}
                    class="w-6 h-6 rounded-full"
                    referrerpolicy="no-referrer"
                />
            {:else}
                <div class="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                    <span class="text-[10px] font-bold text-white">
                        {($user.displayName || $user.email || '?')[0].toUpperCase()}
                    </span>
                </div>
            {/if}
            <span class="text-xs text-white/60 hidden md:inline max-w-[120px] truncate">
                {$user.displayName || $user.email}
            </span>
        </div>
        <button
            on:click={handleSignOut}
            class="text-xs text-white/40 hover:text-white/60 transition-colors font-semibold"
        >
            Sign out
        </button>
    </div>
{:else}
    <div class="flex items-center space-x-2">
        <a
            href={loginHref}
            class="px-3 py-2 rounded-lg text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-all"
        >
            Sign in
        </a>
        <a
            href={signupHref}
            class="px-3.5 py-2 rounded-lg text-xs font-bold bg-white text-black hover:bg-neutral-100 transition-all shadow-md"
        >
            Create account
        </a>
    </div>
{/if}
