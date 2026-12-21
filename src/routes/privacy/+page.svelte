<script lang="ts">
  /* Every statement here was checked against the code and the live settings on
   * 2026-12-20. If you change what VetNotes collects, stores or sends, change
   * this page in the same pull request. Things that would make it untrue:
   *   - the editor masking names, or masking the transcript it saves
   *   - any upload of audio
   *   - selling information, or using notes, transcripts or chats to train AI,
   *     anonymised or not
   *   - a different AI service, or a different location for it or the database
   *   - Subscribe opening on the pricing page (payments are then live)
   *   - the Google Analytics "user-provided data" setting being switched back on
   *     (Admin > Data collection. The owner confirmed it off on 2026-12-20. It
   *     cannot be checked from the public gtag.js: that file shows detection
   *     "true" for every property compared, whatever the setting.)
   */
  import {
    OPERATOR_ABN,
    OPERATOR_NAME,
    PRIVACY_APPROVED,
    PRIVACY_EMAIL,
    PRIVACY_UPDATED
  } from '$lib/constants/legal';
</script>

<svelte:head>
  <title>Privacy policy | VetNotes</title>
  <meta
    name="description"
    content="What VetNotes collects, where it goes, who can see it, how long it is kept, and how to ask for a copy, a correction or deletion."
  />
</svelte:head>

<div class="page">
  <article>
    {#if !PRIVACY_APPROVED}
      <p class="draft" role="note"><strong>Draft for review.</strong> This wording has not been approved and is not yet our policy.</p>
    {/if}

    <h1>Privacy policy</h1>
    <p class="meta">
      VetNotes (vetnotes.me) is run by {OPERATOR_NAME}, ABN {OPERATOR_ABN}. Last updated {PRIVACY_UPDATED}.
      Contact: <a href="mailto:{PRIVACY_EMAIL}">{PRIVACY_EMAIL}</a>
    </p>

    <p>
      This policy covers the vetnotes.me website, including notes you send from it to VetSorcery. VetSorcery,
      aiva.help and our VetScribe phone app have their own policies. VetScribe works differently: it does upload
      consult audio.
    </p>

    <h2>The short version</h2>
    <ul>
      <li>This website never sends us the audio of your consult. Your browser turns speech into text, and its maker may receive the audio to do that.</li>
      <li>If you are signed in, the text of each recording is sent to our server. With AI drafting on, it goes on to Google's AI service. If a Gemini key is saved in your browser, the text goes straight to Google instead, signed in or not. Some contact details are masked first. Names are not.</li>
      <li>We do not save a note unless you press "Send to VetSorcery". That saves the note and the full, unmasked transcript.</li>
      <li>We do not sell your information or train AI on it.</li>
      <li>Information is handled outside Australia, including in Indonesia and the United States.</li>
      <li><strong>Pet owners:</strong> if your vet uses VetNotes, what you say in the consult, and your name, can be in the text and the saved note. We get this from your vet, not from you. You can ask your vet not to use it.</li>
    </ul>

    <h2>When you record a consult</h2>
    <h3>The audio</h3>
    <p>
      Speech is turned into text by the speech recognition built into your browser, not by us. Chrome and
      Edge send the audio to Google or Microsoft to do this. Other browsers may send it to their maker. The
      page also holds the audio in its own memory while it is open. We do not save it or send it to our servers.
    </p>
    <h3>The text</h3>
    <p>When you stop recording, VetNotes drafts a note from the text. Where the text goes depends on how you use it:</p>
    <ul>
      <li><strong>If a Gemini key is saved in this browser, signed in or not:</strong> the masked text goes from your browser straight to Google, under that key's Google account and Google's terms for it. On Google's free tier, those terms let Google use the text to improve its products and let people review it.</li>
      <li><strong>No saved key, signed out:</strong> the note is drafted in your browser by simple rules. The text is not sent to us.</li>
      <li><strong>No saved key, signed in without AI drafting:</strong> the masked text is still sent to our server, which checks whether your account has AI drafting. If it does not, the server discards the text and the note is drafted in your browser.</li>
      <li><strong>No saved key, signed in with AI drafting (the free pilot or a paid plan):</strong> the masked text goes to our server and then to Google's Vertex AI service, which returns the draft. Our server does not save the text or the draft, although an error log may hold a few characters of a draft that failed.</li>
    </ul>

    <p>
      Google says it does not use Vertex AI customer data to train its models without permission. It may hold
      the text for up to 24 hours to speed up the service, and may keep text that its safety checks flag for up to 90 days, when authorised Google staff may read it.
    </p>
    <h3>What masking does and does not do</h3>
    <p>
      Before the text is used for drafting, your browser tries to replace phone numbers, email addresses, street
      addresses, microchip numbers and similar details. It often misses them, for example a street name of two
      words, a phone number without its area code, or an email address read out loud. It does <strong>not</strong>
      mask the names of people, pets or clinics, or suburbs. Leave out details you do not want sent.
    </p>
    <h3>Telling your clients</h3>
    <p>
      Before you start, tell your client that their voice will be turned into text by your browser's speech
      service, that the text, including names, may be sent to Google's AI outside Australia to draft the note, and
      that the note and full transcript may be saved in your clinic's account. Ask if they agree, and do not record
      if they say no. In some states the law requires everyone's consent.
    </p>

    <h2>When you press "Send to VetSorcery"</h2>
    <p>
      If your sign-in belongs to a clinic on VetSorcery, this saves the following in that clinic's account. If it does not, or VetSorcery refuses the save (for example because the clinic's trial or plan has ended), nothing is saved and the page says the save failed.
    </p>
    <ul>
      <li>the drafted note and any suggested charges</li>
      <li>the <strong>full transcript, without masking</strong>, including anything you typed or imported into the editor</li>
      <li>the patient's name, species and record number, if you chose a patient (if no species is known, the note says "canine")</li>
      <li>your name, email address and account ID, and the time</li>
    </ul>
    <p>Changes you type in the editor after the draft appears do not change the drafted note that is saved.</p>
    <p>
      People signed in as members of that clinic can read it, whatever their role, and so can VetSorcery's
      administrators. A note saved to a patient cannot be edited or deleted in the app, and its suggested charges are
      added to a draft invoice. A note saved without a patient can be attached to one later by any member of the clinic.
    </p>
    <p>
      The home page may also load up to 100 of your clinic's patient records into your browser, so you can choose
      one. It shows the pet's name, species, breed and owner's name. Other details on those records can be
      downloaded with them.
    </p>

    <h2>Your account</h2>
    <p>
      VetNotes and VetSorcery share one sign-in, run by Google's Firebase service. We hold your email address, your name and profile photo if your Google or VetSorcery account has them, how you signed in, your plan, any clinic you belong to and your role there, and your marketing choice. We may also keep notes of when we emailed, phoned or texted you and what was said. Creating an
      account also creates a VetSorcery account. We may email you about getting started, and our team is told
      by email that you joined.
    </p>
    <p>
      New accounts are recorded as able to receive marketing email from us. You can refuse at any time by
      emailing <a href="mailto:{PRIVACY_EMAIL}">{PRIVACY_EMAIL}</a> or by using the unsubscribe link in a marketing email.
    </p>

    <h2>The free pilot and payments</h2>
    <p>
      If you ask for the free pilot, we receive whatever you put in your email, such as your clinic, name and
      mobile number. We record your email address and the pilot's end date against your account.
    </p>
    <p>
      VetNotes does not take payments on this site at present. For any paid VetNotes subscription, the card details are entered with Stripe and we do not receive the card number. If you start from this site, we give Stripe your email address and account ID. We keep the name and email address used at checkout, the Stripe reference numbers, the plan and price, and the subscription's status and dates.
    </p>

    <h2>CPD Academy</h2>
    <p>
      If you open a case while signed in, we record each attempt, the time of each step, the answers you choose or
      type (without masking), your scores and whether you passed. When you finish a module we keep a completion
      record, whether or not you passed, and a certificate if one is issued.
    </p>
    <p>
      <strong>Completion records and certificates can be checked, without signing in, by anyone who has the record's ID or link.</strong>
      The check shows your name, the activity, the hours and the date. A certificate's link uses a random code. A
      completion record's ID is made from your VetNotes account ID and the module, so someone who knows your account
      ID, such as a colleague at your clinic, could work it out. If your account has no name, the check may show the
      first part of your email address, and a completion record you print may show the whole address.
    </p>

    <h2>Decisions made by software</h2>
    <p>
      The CPD Academy marks answers automatically. The software uses your answers, your attempts and your plan to
      decide whether you pass, how many attempts you have and whether a certificate is issued. Email us if you want a
      person to check a result. AI also drafts notes and charges are suggested automatically, but these are drafts
      for the vet to check. They do not decide an animal's care.
    </p>

    <h2>Support chat</h2>
    <p>
      Messages in the chat bubble are answered by Google's Gemini AI, a different Google service from the one that
      drafts notes. We use a paid Gemini plan, and Google says it does not use these messages to improve its products. It also says it keeps these messages and replies for 55 days to check for misuse, and that
      authorised staff may review them. We save your message, the reply and the page you were on and, if you are signed
      in, your name, email address and account ID. A chat can also become a support ticket, which is saved and emailed
      to our team.
    </p>
    <p>
      <strong>Nothing in the chat is masked</strong>, so please do not type or say client or patient details there. The
      chat's microphone button uses your browser's speech recognition, so its maker may receive the audio. If you attach
      an image, it is sent to our server but is not saved or passed to the AI. Its file name is.
    </p>

    <h2>Analytics and server logs</h2>
    <p>
      We use Google Analytics to see how the site is used. It starts when a page opens, sets cookies, and receives the
      address of each page you visit, which on some pages includes a record or account reference. It also receives
      information about your device, your approximate location, and actions such as scrolling, clicks on links to
      other sites, file downloads and when you start or submit a form.
    </p>
    <p>
      We have switched off the Google Analytics setting that collects contact details appearing on a page.
      You can block Google Analytics with your browser's settings or an extension and VetNotes will still work.
    </p>
    <p>
      Our server logs record requests to the site and to the support chat. They can include your IP address, browser
      and the page address, and are kept for 30 days. Google hosts the site and runs sign-in, and says it keeps IP
      addresses for a few months for hosting and a few weeks for sign-in.
    </p>

    <h2>What is kept in your browser</h2>
    <ul>
      <li><strong>Your current draft,</strong> including the unmasked transcript, stays in that browser tab so a reload does not lose it. "Clear workspace" removes it. Closing the tab normally does too, but reopening the tab can bring it back, so use "Clear workspace" on a shared computer. Signing out does not remove it. A draft more than 12 hours old is deleted the next time the page opens.</li>
      <li><strong>A Gemini key,</strong> if you add one, stays in that browser as plain text until you blank it in Settings. Signing out does not remove it. If your VetSorcery profile holds a key, it is copied to the browser whenever you open VetNotes signed in with no key saved, so email us to have it taken off your profile. Do not save a key on a shared computer.</li>
      <li><strong>A sign-in cookie</strong> that lasts up to an hour and is renewed while you are signed in, plus the sign-in details Firebase keeps until you sign out.</li>
      <li><strong>Settings,</strong> such as the colour theme, a random ID and a count of notes sent.</li>
      <li><strong>Google Analytics cookies,</strong> and a support chat ID that lasts for that tab.</li>
    </ul>
    <p>
      "Export .vet" saves a file to your own device. It is not encrypted, so store it as you would any patient
      record. We do not upload files opened in the free reader.
    </p>

    <h2>Why we use this information</h2>
    <p>
      To run VetNotes: to sign you in, draft and save notes when you ask, add suggested charges to a draft invoice, keep CPD records, answer support
      questions, manage pilots and subscriptions, contact you about your account, send you marketing email unless you refuse it, keep the service working and understand how the site is used.
    </p>
    <p>
      <strong>We do not sell your information or train AI on it.</strong> What Google may do with text sent to its AI services is set by Google's terms, as described above.
    </p>

    <h2>Who else handles it, and where</h2>
    <div class="table">
      <table>
        <thead><tr><th>Who</th><th>What for</th><th>Where</th></tr></thead>
        <tbody>
          <tr><td>Google Cloud</td><td>The VetNotes website and server</td><td>Australia (Sydney), through a worldwide delivery network</td></tr>
          <tr><td>Google Cloud (Firestore)</td><td>Saved notes, accounts, CPD records and support chats</td><td>Indonesia (Jakarta)</td></tr>
          <tr><td>Google Vertex AI</td><td>Drafting notes</td><td>Any country where Google runs the service</td></tr>
          <tr><td>Google Firebase</td><td>Sign-in</td><td>United States</td></tr>
          <tr><td>Google Cloud (VetSorcery server)</td><td>Setting up accounts, support chat, email alerts, and working out suggested charges from saved notes, which include the transcript</td><td>United States</td></tr>
          <tr><td>Google Gemini</td><td>Answering support chat</td><td>Not tied to one country</td></tr>
          <tr><td>Cloudflare</td><td>Passing on email sent to our aiva.vet address</td><td>Worldwide network</td></tr>
          <tr><td>Google Analytics and Gmail</td><td>Site statistics and our email</td><td>Outside Australia, including the United States</td></tr>
          <tr><td>Your browser's maker</td><td>Turning speech into text</td><td>Set by that company</td></tr>
          <tr><td>Stripe</td><td>Payments, for any paid subscription</td><td>Outside Australia, including the United States and India</td></tr>
        </tbody>
      </table>
    </div>

    <h2>How we protect it</h2>
    <p>
      Information is encrypted when it is sent and when it is stored on Google Cloud. Access rules limit a clinic's
      saved notes to people signed in to that clinic and to our administrators. No system is completely secure. If a
      data breach is likely to cause you serious harm, we will tell you and the Office of the Australian Information
      Commissioner, as the law requires.
    </p>

    <h2>How long we keep it</h2>
    <p>
      Nothing automatically deletes saved notes, account details, CPD records, pilot and subscription records, support
      chats, support tickets or emails to us. We keep them until you or your clinic ask us to delete them and we can, or
      until we no longer need them. Something we delete can stay in our database backups for about another 14 days, and
      Google can take up to 180 days to clear deleted sign-in details. Google Analytics data is kept for the period set
      in our Google Analytics account. Stripe keeps payment records under its own policy.
    </p>

    <h2>See, correct or delete your information</h2>
    <p>
      There is no delete button in VetNotes yet, so we do this by hand, free of charge. Email <a href="mailto:{PRIVACY_EMAIL}">{PRIVACY_EMAIL}</a>, from the
      address you sign in with if you have an account, and say what you want to see, correct or delete. We may need to
      check who you are. We will answer within 30 days. Some things we may not be able to find or remove, such as a
      chat you sent while signed out or a record a clinic must keep by law. If so, we will tell you why.
    </p>
    <p>
      If you are a pet owner, you can ask your vet clinic or email us. Tell us the clinic, your pet's name and the date
      of the visit so we can find the record. The clinic decides what goes in your pet's record, so we will usually
      contact it before we change or delete anything.
    </p>

    <h2>Complaints</h2>
    <p>
      If you think we have mishandled your information, email <a href="mailto:{PRIVACY_EMAIL}">{PRIVACY_EMAIL}</a> and tell us what happened. We will look into it
      and reply in writing within 30 days. If we do not, or you are not satisfied with our answer, you can complain to the
      Office of the Australian Information Commissioner at
      <a href="https://www.oaic.gov.au" rel="noopener">oaic.gov.au</a> or on 1300 363 992.
    </p>

    <h2>Changes</h2>
    <p>When this policy changes we will update this page and the date at the top. Email us if you need a copy in another form.</p>
  </article>
</div>

<style>
  .page { background: #f8fafc; padding: 3rem 1rem 4rem; }
  article { max-width: 44rem; margin: 0 auto; background: #fff; color: #334155; border: 1px solid #e2e8f0; border-radius: 1rem; padding: 2.5rem; line-height: 1.65; }
  h1 { font-size: 2rem; font-weight: 800; line-height: 1.2; color: #0f172a; margin-bottom: .5rem; }
  h2 { font-size: 1.25rem; font-weight: 700; color: #0f172a; margin: 2.25rem 0 .5rem; }
  h3 { font-weight: 700; color: #0f172a; margin: 1.25rem 0 .25rem; }
  p { margin: .5rem 0; }
  ul { list-style: disc; padding-left: 1.25rem; margin: .5rem 0; }
  li { margin: .4rem 0; }
  a { color: #1d4ed8; text-decoration: underline; }
  .meta { color: #475569; font-size: .95rem; }
  .draft { background: #fef3c7; color: #78350f; border: 1px solid #fcd34d; border-radius: .5rem; padding: .75rem 1rem; margin: 0 0 1.5rem; }
  .table { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: .95rem; margin-top: .5rem; }
  th, td { text-align: left; vertical-align: top; padding: .5rem .75rem .5rem 0; border-bottom: 1px solid #e2e8f0; }
  th { color: #0f172a; }
  @media (max-width: 640px) { .page { padding: 1rem .5rem 3rem; } article { padding: 1.25rem; } }
</style>
