<svelte:head>
	<title>Privacy Policy | aiva.vet notes</title>
	<meta
		name="description"
		content="Privacy Policy for aiva.vet notes, operated by AIVA Pty Ltd (ABN 85 693 383 292). How we handle personal information under the Australian Privacy Act 1988 and Australian Privacy Principles."
	/>
</svelte:head>

<div class="min-h-screen bg-slate-50 py-14 px-4 text-slate-800">
	<article class="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 md:p-12 space-y-8">
		<header class="border-b border-slate-200 pb-6">
			<p class="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">aiva.vet notes · Legal</p>
			<h1 class="text-3xl md:text-4xl font-extrabold text-slate-900">Privacy Policy</h1>
			<p class="text-sm text-slate-500 mt-2">Last updated: 27 December 2026 · AIVA Pty Ltd (ABN 85 693 383 292)</p>
		</header>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">1. Overview and Australian Privacy Principles</h2>
			<p>
				<strong>AIVA Pty Ltd</strong> (ABN 85 693 383 292) operates <strong>aiva.vet notes</strong>.
				We handle personal information in accordance with the <em>Privacy Act 1988</em> (Cth) and the Australian Privacy
				Principles (APPs). Veterinary records are not covered by US HIPAA (which applies to human healthcare).
			</p>
		</section>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">2. Information we collect</h2>
			<ul class="list-disc pl-5 space-y-2">
				<li>
					<strong>Account details:</strong> Your email address and authentication identifiers when you sign in
					(managed through Firebase Authentication).
				</li>
				<li>
					<strong>Consultation transcripts and drafts:</strong> When you use a Pro or pilot plan for cloud AI
					structuring, the consultation transcript text is sent to our server endpoint to generate a draft SOAP note.
					Phone numbers, email addresses, and street addresses in common written formats are masked in the browser
					before text is sent, though names are not masked and pattern matching can miss some numbers or addresses.
				</li>
				<li>
					<strong>Browser speech-to-text:</strong> Live dictation uses your browser's own speech recognition service,
					which receives microphone audio directly under your browser vendor's privacy policy.
				</li>
				<li>
					<strong>Billing records:</strong> Subscription payments are processed by Stripe. We store subscription status
					and Stripe customer/subscription identifiers; we never see or store your card number.
				</li>
			</ul>
		</section>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">3. Local-only modes (free reader and unauthenticated editor)</h2>
			<ul class="list-disc pl-5 space-y-2">
				<li>
					<strong>Free <code>.vet</code> reader (<a href="/open" class="text-blue-600 hover:underline">/open</a>):</strong>
					Files you open in the reader are parsed and verified in your browser and are not uploaded to our servers.
				</li>
				<li>
					<strong>Keyword-rule editor:</strong> Without a signed-in Pro/pilot plan, local keyword rules draft in your browser.
				</li>
				<li>
					<strong>Own Gemini API key:</strong> If you supply your own Gemini API key in Settings, transcript text goes
					straight from your browser to Google under your own key and Google's terms for that key.
				</li>
			</ul>
		</section>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">4. Storage, infrastructure, and security</h2>
			<p>
				aiva.vet notes runs on Google Cloud Platform (Cloud Run and Firebase), with encryption in transit (TLS) and
				encryption at rest (AES-256). Access to account data and subscription records is scoped to your authenticated
				account. Google Cloud's data centres hold their own independent third-party security attestations; AIVA Pty Ltd
				itself does not hold an independent security certification at this time.
			</p>
		</section>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">5. Third-party service providers</h2>
			<p>
				Depending on the features you use, data may be processed by Google Cloud / Firebase (hosting, authentication,
				and database), Google Gemini API (AI SOAP structuring on Pro/pilot plans or with your own API key), and Stripe
				(subscription billing). Some infrastructure or model endpoints may process data outside Australia.
			</p>
		</section>

		<section class="space-y-3 text-sm leading-relaxed text-slate-700">
			<h2 class="text-lg font-bold text-slate-900">6. Access, correction, deletion, and complaints</h2>
			<p>
				You can request access to, correction of, or deletion of personal information we hold about your account by
				emailing <a href="mailto:hello@aiva.vet" class="text-blue-600 hover:underline">hello@aiva.vet</a>. If you have
				a privacy complaint and are not satisfied with our response, you may contact the Office of the Australian
				Information Commissioner (OAIC) at <code>oaic.gov.au</code>.
			</p>
		</section>

		<footer class="pt-6 border-t border-slate-200 flex flex-wrap gap-4 text-xs text-slate-500">
			<a href="/pricing" class="hover:text-slate-900 underline">Pricing</a>
			<a href="/terms" class="hover:text-slate-900 underline">Terms of Service</a>
			<a href="/refunds" class="hover:text-slate-900 underline">Refund Policy</a>
			<a href="/" class="hover:text-slate-900 underline">Back to editor</a>
		</footer>
	</article>
</div>
