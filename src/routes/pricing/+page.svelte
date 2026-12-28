<script lang="ts">
  import { onMount } from 'svelte';

  // One price for the scribe (owner decision 2026-12-11): A$49 a month per vet,
  // after a free 30-day pilot that a vet sets up by hand
  // (scripts/ops/pilot-pro-grant.mjs). There is no cheaper tier on this page and
  // no "free in beta" plan. The editor still opens without an account; it then
  // drafts with keyword rules, not AI, and the page says so in a sentence below
  // the cards instead of listing it as a plan.
  //
  // Only the cloud AI note is gated by the paid plan (/api/soap/structure). Copying
  // the draft and sending it to VetSorcery need no plan; they stay on the card
  // because they are what a vet does with the draft.
  //
  // The pilot is asked for by email, not through /tickets: that page writes to
  // Firestore from the browser and the rules refuse every client create, so a
  // ticket cannot be filed. The pilot button comes first and Subscribe second,
  // because Subscribe charges at once.
  //
  // What this page shows for Pro is decided by `proPageView` from what the
  // SERVER reports about the signed-in vet — never from `?pro_paid=1` alone,
  // which anyone can type. See `$lib/billing/proPageState.ts`.
  import ManageSubscriptionButton from '$lib/components/ManageSubscriptionButton.svelte';
  import { billingFetch, fetchProStatus, type ProStatus } from '$lib/billing/proClient';
  import {
    accountFromStatus,
    proPageView,
    RECHECK_INTERVAL_MS,
    RECHECK_MAX_ATTEMPTS
  } from '$lib/billing/proPageState';
  import { TERMS_VERSION } from '$lib/constants/legal';

  let proBusy = $state(false);
  let proError = $state('');

  // "I agree to the Terms and Refund Policy". Unticked until the buyer ticks
  // it; the checkout route refuses without it, so this is not the only check.
  let agreedToTerms = $state(false);
  let agreeBox: HTMLInputElement | undefined = $state();

  // `undefined` until the server answers; `null` if it could not be reached.
  let proStatus = $state<ProStatus | null | undefined>(undefined);
  let paidFlag = $state(false);
  let cancelledFlag = $state(false);
  let recheckAttempts = $state(0);
  let recheckTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  const proView = $derived(
    proPageView({
      paidFlag,
      cancelledFlag,
      account: accountFromStatus(proStatus),
      manageable: proStatus?.manageable === true,
      recheckExhausted: recheckAttempts >= RECHECK_MAX_ATTEMPTS
    })
  );

  // Ask the server; while a payment is still being confirmed, ask again shortly.
  async function refreshProStatus() {
    clearTimeout(recheckTimer);
    const next = await fetchProStatus();
    if (disposed) return;
    proStatus = next;
    if (proView.shouldRecheck) {
      recheckTimer = setTimeout(() => {
        if (disposed) return;
        recheckAttempts += 1;
        refreshProStatus();
      }, RECHECK_INTERVAL_MS);
    }
  }

  function checkAgain() {
    recheckAttempts = 0;
    refreshProStatus();
  }

  onMount(() => {
    disposed = false;
    const query = new URLSearchParams(window.location.search);
    paidFlag = query.get('pro_paid') === '1';
    cancelledFlag = query.get('pro_cancelled') === '1';
    if (paidFlag || cancelledFlag) {
      const clean = new URL(window.location.href);
      clean.searchParams.delete('pro_paid');
      clean.searchParams.delete('pro_cancelled');
      window.history.replaceState(window.history.state, '', clean);
    }
    refreshProStatus();
    return () => {
      disposed = true;
      clearTimeout(recheckTimer);
    };
  });

  // The server says this vet already has a Pro subscription (it asked Stripe),
  // even if the entitlement has not reached this page yet.
  let alreadySubscribed = $state(false);
  async function startProCheckout() {
    if (!agreedToTerms) {
      proError = 'Please tick the box to agree to the Terms and Refund Policy first.';
      agreeBox?.focus();
      return;
    }
    proBusy = true;
    proError = '';
    try {
      const res = await billingFetch('/api/pro/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          return_path: '/pricing',
          accept_terms: agreedToTerms,
          terms_version: TERMS_VERSION
        })
      });

      if (res.status === 401) {
        window.location.href = '/login?redirectTo=%2Fpricing';
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        window.location.href = data.url;
        return;
      }
      if (res.status === 409 && data?.code === 'already_subscribed') {
        alreadySubscribed = true;
        proError = 'This account already has an aiva.vet notes Pro subscription. You have not been charged again.';
        refreshProStatus();
        return;
      }
      if (data?.code === 'terms_not_accepted') {
        proError = 'Please tick the box to agree to the Terms and Refund Policy first.';
        return;
      }
      if (data?.code === 'terms_version_stale') {
        proError = 'The Terms have changed since this page was loaded. Reload the page and agree again.';
        return;
      }
      proError =
        data?.configured === false
          ? 'Pro checkout is not available just yet — please try again shortly.'
          : 'Could not start checkout. Please try again.';
    } catch {
      proError = 'Could not reach checkout. Please check your connection and try again.';
    } finally {
      proBusy = false;
    }
  }

  // The address is already published on /press. The request is the vet's own
  // email from their own mail app; nothing is sent by this site.
  const PILOT_EMAIL = 'hello@aiva.vet';
  const PILOT_MAILTO =
    `mailto:${PILOT_EMAIL}?subject=${encodeURIComponent('Free 30-day scribe pilot')}` +
    `&body=${encodeURIComponent('Clinic: \r\nVet: \r\nMobile: \r\nEmail address you will sign in to aiva.vet notes with: \r\nBest time for a call: \r\n')}`;

  // Subscribe stays hidden until the owner has approved terms, privacy and a refund policy and
  // switched on the Stripe Customer Portal for cancelling (owner, 2026-12-18). Until then the only
  // way in is the free 30-day pilot, set up by hand. Flip this to true to show Subscribe again.
  import { SUBSCRIBE_OPEN } from '$lib/billing/availability';

  const tiers = [
    {
      name: 'aiva.vet notes Pro',
      price: 'A$49',
      period: 'a month per vet',
      tagline: 'The scribe. Free 30-day pilot first, set up with you by the vet who built it. No card.',
      features: [
        'AI drafts the SOAP note from what you say in the consult',
        'You check the draft, then copy it into your own practice system',
        'Send notes to VetSorcery, if your clinic uses it',
        'The free 30 days end by themselves. Nothing is charged unless you then subscribe'
      ],
      cta: { label: 'Subscribe: A$49 a month', action: 'pro' },
      secondary: { label: 'Ask for the free 30 days', href: PILOT_MAILTO },
      note: 'Subscribe charges A$49 today. There is no free month this way: for the free 30 days use the button above. The charge is for the account you sign in with: one vet.',
      highlight: true
    },
    {
      name: 'CPD Academy',
      price: 'Free cases',
      period: 'certification launching soon',
      tagline: 'Interactive clinical cases with a verifiable CPD trail.',
      features: [
        'Completable clinical cases (cardiology, dermatology, surgery)',
        'Verifiable CPD hour logging',
        'Case-by-case scoring and feedback',
        'Paid certification (CPD Pass) launching soon'
      ],
      cta: { label: 'Browse CPD cases', href: '/cpd' },
      secondary: null,
      note: '',
      highlight: false
    },
    {
      name: 'VetSorcery Practice OS',
      price: 'Paid plans',
      period: 'on vetsorcery.com',
      tagline: 'The full practice-management system for clinics.',
      features: [
        'Appointments, boards and patient records',
        'Billing staged straight from the clinical plan',
        'Dental charting and S8 controlled-drug register',
        'aiva.vet notes included in practice workflows'
      ],
      cta: { label: 'See practice plans', href: 'https://vetsorcery.com/pricing', external: true },
      secondary: { label: 'Try the live demo', href: 'https://vetsorcery.com/demo', external: true },
      note: '',
      highlight: false
    }
  ];
</script>

<svelte:head>
  <title>Pricing | aiva.vet notes</title>
  <meta
    name="description"
    content="The aiva.vet notes scribe is A$49 a month per vet, after a free 30-day pilot with no card. CPD Academy cases are free. Practice-management plans are on vetsorcery.com."
  />
</svelte:head>

<div class="min-h-screen bg-slate-50 py-16 px-4">
  <div class="max-w-6xl mx-auto">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-extrabold text-slate-900 mb-3">The scribe: A$49 a month per vet</h1>
      <p class="text-lg text-slate-600 max-w-2xl mx-auto">
        Free for 30 days first, set up with you by the vet who built it. No card.
        After that it is A$49 a month per vet, or you stop.
      </p>
    </div>

    {#if proView.notice === 'active'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-emerald-900"
        role="status"
        data-testid="pro-notice-active"
      >
        <p class="font-semibold">Payment received. Pro is active on this account.</p>
        <p class="text-sm mt-1">
          You can change your card, get invoices or cancel at any time with Manage subscription.
        </p>
      </div>
    {:else if proView.notice === 'checking'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-slate-300 bg-white px-5 py-4 text-slate-700"
        role="status"
      >
        Checking your account…
      </div>
    {:else if proView.notice === 'confirming'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900"
        role="status"
        data-testid="pro-notice-confirming"
      >
        <p class="font-semibold">We're confirming your payment.</p>
        <p class="text-sm mt-1">
          Pro is not active on this account yet. This page checks again every few seconds. Please
          do not pay a second time.
        </p>
      </div>
    {:else if proView.notice === 'unconfirmed'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900"
        role="status"
        data-testid="pro-notice-unconfirmed"
      >
        <p class="font-semibold">We have not been able to confirm a payment for this account.</p>
        <p class="text-sm mt-1">
          Pro is not active on this account. If your card was charged, please do not pay again:
          <a href="mailto:support@vetsorcery.com" class="underline">email support</a> so we can check it.
        </p>
        <button
          type="button"
          onclick={checkAgain}
          class="mt-3 px-3 py-1.5 rounded-lg text-sm font-semibold border border-amber-400 hover:bg-amber-100"
        >
          Check again
        </button>
      </div>
    {:else if proView.notice === 'sign_in_to_confirm'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-slate-300 bg-white px-5 py-4 text-slate-700"
        role="status"
      >
        <a href="/login?redirectTo=%2Fpricing%3Fpro_paid%3D1" class="text-blue-600 font-semibold hover:underline">Sign in</a>
        to see whether Pro is active on your account.
      </div>
    {:else if proView.notice === 'cancelled'}
      <div
        class="max-w-2xl mx-auto mb-8 rounded-xl border border-slate-300 bg-white px-5 py-4 text-slate-700"
        role="status"
      >
        Checkout was not completed, so Pro was not started on this account.
      </div>
    {/if}

    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {#each tiers as tier, i}
        <div
          class="bg-white rounded-2xl border p-8 flex flex-col {tier.highlight
            ? 'border-blue-500 shadow-lg shadow-blue-100 ring-1 ring-blue-500'
            : 'border-slate-200 shadow-sm'}"
        >
          <h2 class="text-xl font-bold text-slate-900">{tier.name}</h2>
          <p class="text-sm text-slate-500 mt-1 min-h-[2.5rem]">{tier.tagline}</p>

          <div class="my-6">
            <span class="text-3xl font-extrabold text-slate-900">{tier.price}</span>
            <span class="text-sm text-slate-500 ml-2">{tier.period}</span>
          </div>

          <ul class="space-y-3 mb-8 flex-1">
            {#each tier.features as feature}
              <li class="flex items-start gap-2 text-sm text-slate-700">
                <span class="text-blue-600 mt-0.5">✓</span>
                <span>{feature}</span>
              </li>
            {/each}
          </ul>

          <div class="space-y-2">
            {#if tier.cta.action === 'pro'}
              {#if proView.cta === 'manage'}
                <p class="text-sm font-medium text-emerald-700 text-center" data-testid="pro-active">
                  ✓ Pro is active on this account.
                </p>
                <ManageSubscriptionButton />
              {:else if proView.cta === 'included'}
                <p class="text-sm text-slate-600 text-center" data-testid="pro-included">
                  Pro features are already active on this account through your current plan. There is
                  nothing to buy here.
                </p>
              {:else if proView.cta === 'checking'}
                <button
                  type="button"
                  disabled
                  class="block w-full text-center px-4 py-2.5 rounded-xl font-semibold bg-blue-600 text-white opacity-60 cursor-not-allowed"
                >
                  {proView.notice === 'confirming' ? 'Confirming your payment…' : 'Checking your account…'}
                </button>
              {:else}
                {#if tier.secondary}
                  <a
                    href={tier.secondary.href}
                    aria-describedby={`pilot-how-${i}`}
                    class="block w-full text-center px-4 py-3 rounded-xl font-semibold transition-colors bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {tier.secondary.label}
                  </a>
                  <p id={`pilot-how-${i}`} class="text-sm text-slate-700 text-center">
                    For clinics in Australia. The button opens an email to
                    <span class="font-semibold select-all">{PILOT_EMAIL}</span>: send your clinic name, your
                    mobile number and the email address you will sign in with, and the vet who built it phones
                    you to set it up.
                  </p>
                {/if}
                {#if SUBSCRIBE_OPEN}
                  <div class="pt-4 mt-4 border-t border-slate-200 space-y-2">
                    {#if tier.note}
                      <p id={`pro-charge-note-${i}`} class="text-sm text-slate-700 text-center">{tier.note}</p>
                    {/if}
                    <label class="flex items-start gap-2 text-sm text-slate-700 text-left">
                      <input
                        type="checkbox"
                        bind:checked={agreedToTerms}
                        bind:this={agreeBox}
                        required
                        data-testid="pro-agree"
                        class="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400"
                      />
                      <span>
                        I agree to the
                        <a href="/terms" target="_blank" rel="noopener" class="text-blue-600 underline">Terms</a>
                        and
                        <a href="/refunds" target="_blank" rel="noopener" class="text-blue-600 underline">Refund Policy</a>.
                      </span>
                    </label>
                    <button
                      type="button"
                      onclick={startProCheckout}
                      disabled={proBusy || alreadySubscribed}
                      data-testid="pro-subscribe"
                      aria-describedby={tier.note ? `pro-charge-note-${i}` : undefined}
                      class="block w-full text-center px-4 py-2.5 rounded-xl font-medium transition-colors text-slate-700 border border-slate-300 hover:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {proBusy ? 'Starting checkout…' : tier.cta.label}
                    </button>
                    {#if proError}
                      <p class="text-sm text-red-600 text-center" role="alert">{proError}</p>
                    {/if}
                    {#if alreadySubscribed}
                      <ManageSubscriptionButton />
                    {/if}
                  </div>
                {/if}
              {/if}
            {:else}
            <a
              href={tier.cta.href}
              target={tier.cta.external ? '_blank' : undefined}
              rel={tier.cta.external ? 'noopener noreferrer' : undefined}
              class="block w-full text-center px-4 py-2.5 rounded-xl font-semibold transition-colors {tier.highlight
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-900 text-white hover:bg-slate-700'}"
            >
              {tier.cta.label}
            </a>
            {#if tier.secondary}
              <a
                href={tier.secondary.href}
                target={tier.secondary.external ? '_blank' : undefined}
                rel={tier.secondary.external ? 'noopener noreferrer' : undefined}
                class="block w-full text-center px-4 py-2.5 rounded-xl font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors"
              >
                {tier.secondary.label}
              </a>
            {/if}
            {/if}
          </div>
        </div>
      {/each}
    </div>

    <p class="text-center text-sm text-slate-600 mt-10 max-w-2xl mx-auto">
      You can <a href="/" class="text-blue-600 hover:underline">open the editor</a> without an account
      or a plan. Without a pilot or a plan it drafts the note with keyword rules, not AI. That is not the
      AI draft the pilot gives you. If you add your own Gemini API key in Settings, the draft is made by
      Google under your own key and Google's terms for that key.
    </p>

    <p class="text-center text-sm text-slate-500 mt-4">
      Questions? Email <a href="mailto:{PILOT_EMAIL}" class="text-blue-600 hover:underline">{PILOT_EMAIL}</a>.
    </p>
    <p class="text-center text-sm text-slate-500 mt-3">
      <a href="/terms" class="text-blue-600 hover:underline">Terms</a>
      ·
      <a href="/refunds" class="text-blue-600 hover:underline">Refund Policy</a>
      ·
      <a href="/privacy" class="text-blue-600 hover:underline">Privacy</a>
    </p>
  </div>
</div>
