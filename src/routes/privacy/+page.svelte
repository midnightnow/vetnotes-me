<svelte:head>
	<title>Privacy Policy | aiva.vet notes</title>
	<meta
		name="description"
		content="How aiva.vet notes (AIVA Pty Ltd, ABN 85 693 383 292) handles audio, transcripts, account data, and billing under the Australian Privacy Principles."
	/>
</svelte:head>

<div class="min-h-screen bg-slate-50 py-16 px-4">
	<article class="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 md:p-12 space-y-8 text-slate-700">
		<header class="border-b border-slate-200 pb-6 space-y-2">
			<p class="text-xs font-semibold uppercase tracking-wider text-blue-600">aiva.vet notes</p>
			<h1 class="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
			<p class="text-sm text-slate-500">
				Last updated: 27 December 2026 &middot; AIVA Pty Ltd (ABN 85 693 383 292), Queensland, Australia
			</p>
		</header>

		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900">1. Overview</h2>
			<p class="text-sm leading-relaxed">
				This policy explains what information AIVA Pty Ltd collects when you use aiva.vet notes, how it is
				processed, and how you can access or delete it under the <em>Privacy Act 1988</em> (Cth) and the
				Australian Privacy Principles (APPs).
			</p>
		</section>

		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900">2. Audio, transcripts, and what is masked</h2>
			<ul class="list-disc pl-5 space-y-2 text-sm leading-relaxed">
				<li>
					<strong>Speech-to-text:</strong> Live dictation uses your browser's built-in speech recognition
					service, which receives the audio to produce text.
				</li>
				<li>
					<strong>Pattern masking before AI structuring:</strong> Before transcript text is sent for AI
					structuring, the browser masks phone numbers, email addresses, and street addresses in common
					written formats. <strong>Names are not masked</strong>, and pattern matching can miss some numbers
					or addresses. Avoid dictating unnecessary client identifying details.
				</li>
				<li>
					<strong>AI structuring:</strong> On an active pilot or Pro plan, the masked transcript is sent to
					our server and Google Gemini to produce the draft SOAP note. If you enter your own Gemini API key
					in Settings, the text goes straight from your browser to Google under your own key and Google's
					terms.
				</li>
				<li>
					<strong>Draft storage:</strong> Working drafts stay in your browser unless you explicitly choose to
					send a note to VetSorcery.
				</li>
				<li>
					<strong>Standalone .vet file reader:</strong> The reader at
					<a href="/open" class="text-blue-600 hover:underline">/open</a> opens and checks `.vet` files
					locally in your browser without uploading them to our servers.
				</li>
			</ul>
		</section>

		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900">3. Account and billing information</h2>
			<p class="text-sm leading-relaxed">
				When you sign in, we store your Firebase Authentication user ID and email address. When you subscribe
				to aiva.vet notes Pro, payment card details are collected and processed directly by Stripe — we do not
				receive or store your full card number. We store your Stripe customer ID, subscription ID, email
				address, and subscription status in Google Cloud Firestore to manage your access.
			</p>
		</section>

		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900">4. Service providers and overseas disclosure</h2>
			<p class="text-sm leading-relaxed">
				We use Google Cloud / Firebase (hosting, authentication, Firestore, and Gemini AI), Stripe (payments
				and billing portal), and Google Analytics (aggregate page views). Some of these providers process
				data on infrastructure outside Australia (including the United States).
			</p>
		</section>

		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900">5. Access, correction, and deletion</h2>
			<p class="text-sm leading-relaxed">
				You can request access to, correction of, or deletion of your account and personal information at any
				time by emailing <a href="mailto:hello@aiva.vet" class="text-blue-600 hover:underline">hello@aiva.vet</a>.
				We retain billing records only as long as required by Australian tax and corporate law. If you have a
				privacy complaint, email us first so we can resolve it; you may also contact the Office of the
				Australian Information Commissioner (OAIC).
			</p>
		</section>

		<footer class="border-t border-slate-200 pt-6 flex flex-wrap gap-4 text-sm text-slate-500">
			<a href="/pricing" class="text-blue-600 hover:underline">Pricing</a>
			<a href="/terms" class="text-blue-600 hover:underline">Terms of Service</a>
			<a href="/refunds" class="text-blue-600 hover:underline">Refund Policy</a>
			<a href="/" class="text-blue-600 hover:underline">Back to editor</a>
		</footer>
	</article>
</div>
