<script lang="ts">
  // One price for the scribe (owner decision 2026-12-11): A$49 a month per vet,
  // after a free 30-day pilot that a vet sets up by hand
  // (scripts/ops/pilot-pro-grant.mjs). There is no cheaper tier on this page and
  // no "free in beta" plan. The editor still opens without an account; it then
  // drafts with keyword rules, not AI, and the page says so in a sentence below
  // the cards instead of listing it as a plan.
  //
  // Only the cloud AI note is gated by the paid plan (/api/soap/structure), so
  // the card lists that and nothing that the unpaid editor also does.
  //
  // The Subscribe button posts to /api/pro/checkout (Stripe price
  // `VETNOTES_PRO_PRICE_ID`), which charges at once: no trial is set there. It
  // 503s with { configured: false } if the env is missing, and the page then
  // shows the not-available message rather than a dead button.
  // CPD certification checkout stays disabled until its Stripe env exists, so
  // that card says "launching soon". Practice-management prices live on
  // vetsorcery.com; we link rather than mirror them.
  let proBusy = $state(false);
  let proError = $state('');

  async function startProCheckout() {
    proBusy = true;
    proError = '';
    try {
      const res = await fetch('/api/pro/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ return_path: '/pricing' })
      });

      if (res.status === 401) {
        window.location.href = '/login?redirectTo=%2Fpricing';
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (data?.url) {
        window.location.href = data.url;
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

  const tiers = [
    {
      name: 'VetNotes Pro',
      price: 'A$49',
      period: 'a month per vet',
      tagline: 'The scribe. Free 30-day pilot first, set up with you by a vet. No card.',
      features: [
        'AI drafts the SOAP note from what you say in the consult',
        'You check the draft, then copy it into your own practice system',
        'Send notes to VetSorcery, if your clinic uses it',
        'After the pilot: A$49 a month per vet, or you stop'
      ],
      cta: { label: 'Subscribe', action: 'pro' },
      secondary: { label: 'Ask for a free pilot', href: '/tickets' },
      note: 'Subscribe charges A$49 today. For the free pilot, ask first.',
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
        'VetNotes included in practice workflows'
      ],
      cta: { label: 'See practice plans', href: 'https://vetsorcery.com/pricing', external: true },
      secondary: { label: 'Try the live demo', href: 'https://vetsorcery.com/demo', external: true },
      note: '',
      highlight: false
    }
  ];
</script>

<svelte:head>
  <title>Pricing | VetNotes</title>
  <meta
    name="description"
    content="The VetNotes scribe is A$49 a month per vet, after a free 30-day pilot. CPD Academy cases are free. Practice-management plans are on vetsorcery.com."
  />
</svelte:head>

<div class="min-h-screen bg-slate-50 py-16 px-4">
  <div class="max-w-6xl mx-auto">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-extrabold text-slate-900 mb-3">Simple, honest pricing</h1>
      <p class="text-lg text-slate-600 max-w-2xl mx-auto">
        The VetNotes scribe is A$49 a month per vet, after a free 30-day pilot that a vet
        sets up with you. No card for the pilot.
      </p>
    </div>

    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {#each tiers as tier}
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
              <button
                type="button"
                onclick={startProCheckout}
                disabled={proBusy}
                class="block w-full text-center px-4 py-2.5 rounded-xl font-semibold transition-colors bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {proBusy ? 'Starting checkout…' : tier.cta.label}
              </button>
              {#if proError}
                <p class="text-sm text-red-600 text-center">{proError}</p>
              {/if}
              {#if tier.secondary}
                <a
                  href={tier.secondary.href}
                  class="block w-full text-center px-4 py-2.5 rounded-xl font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors"
                >
                  {tier.secondary.label}
                </a>
              {/if}
              {#if tier.note}
                <p class="text-xs text-slate-500 text-center">{tier.note}</p>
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
      or a plan. Without a plan or a pilot it drafts the note with keyword rules, not AI.
    </p>

    <p class="text-center text-sm text-slate-400 mt-4">
      Questions? <a href="/tickets" class="text-blue-600 hover:underline">Open a support ticket</a>
      — a real person reads every one.
    </p>
  </div>
</div>
