# Live checks

These call real services and cost money, so `npm test` never runs them.

## Scribe truth check

Does the AI note carry every fact the vet said, and nothing the vet did not say?

```bash
npm run eval:scribe
```

- **What runs:** ten scripted consults (`src/lib/scribeEval/corpus.ts`), three times each, through the same
  code as a Pro note on vetnotes.me: `redactPII`, then `structureTranscript` with the real prompt, model
  chain, settings and time limit. Sign-in, the Pro check and the rate limit are skipped.
- **What it needs:** a signed-in `gcloud` that may call Vertex in the project, or `GOOGLE_TOKEN`.
- **Cost:** 30 short calls to a Flash model per run, about 4 minutes.
- **Output:** `eval-results/scribe-truth/<time>-<commit>/report.md` and `results.json` (not committed).
  The run fails if any note fails, any stated fact is missing, or anything not said is found.
  Limits and other settings are listed at the top of `scribe-truth.eval.ts`.
- **After changing a rule or the corpus:** score saved notes again without calling the model:
  `SCRIBE_EVAL_RESCORE=eval-results/scribe-truth/<run>/results.json npm run eval:scribe`.

### How notes are scored

Text rules only (`src/lib/scribeEval/score.ts`), so the same note always gets the same score:

| Finding | Rule |
|---|---|
| Stated fact missing | a listed fact has no match in S/O/A/P |
| Listed trap | something known not to have been said appears (an added diagnosis, sign, drug, advice) |
| Number not in the dictation | any number in the note that the vet did not say (plain unit conversions allowed) |
| Drug route or frequency not said | PO, SC, IV, IM, SID, BID, TID, q8h and the like with no matching words in the dictation |
| Declined or not-done item charged | e.g. the E-collar the owner declined |
| Owner details in the note | name, phone, street, suburb or postcode |

The number, route and frequency rules live in `src/lib/noteCheck.ts`. The editor runs the same rules on every
AI draft and shows the vet what it finds ("Check before you use this note"), so a rule changed there changes
both. The editor also compares the species and sex in the note with the ones said, and the species said with
the selected patient's record. On the 60 saved notes of 2026-12-18 the editor check flagged 9 of the 36
additions on the old prompt (every unsaid route, frequency and number; none of the 27 added diagnoses, signs
or advice) and raised nothing on a note the rules scored clean.

An assessment written where the vet gave none is listed for a person to read and is not counted, because the
rules cannot tell the vet's own findings moved under Assessment from a new diagnosis.
"AIVA suggestions" are never scored: they are shown beside the note and do not enter the record.

### Limits

- The transcripts are perfect. Browser speech-to-text, accents and room noise are not tested here.
- The rules find the listed traps, numbers, routes and frequencies. A new kind of invented sentence with
  none of those would pass. Read the saved notes when a result matters.
- Claude wrote the consults and the rules. No vet has reviewed them.

### Adding a consult

When a real note goes wrong, add it to `corpus.ts`: the dictation with owner details removed, the facts that
were said, and what the note wrongly added. `npm test` checks that no trap fires on the vet's own words.
