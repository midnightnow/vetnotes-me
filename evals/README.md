# Offline scribe scoring

Live model evaluation is disabled. No environment flag enables paid calls. A future live runner requires explicit owner authorisation, an enforced spending ceiling and isolated credentials. Stripe test approval does not apply.

Use only synthetic saved outputs. Run in a network-denied workspace without cloud secrets. The scorer refuses missing inputs and cannot fall back to live inference.

```bash
SCRIBE_EVAL_RESCORE=/absolute/path/to/results.json npm run eval:scribe
```

Output goes to a new rescore folder. Failed quality assertions are findings. Do not relax thresholds to pass a run.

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
