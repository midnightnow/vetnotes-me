/**
 * Scribe truth check, live run. NOT part of `npm test`: it calls the real model and costs money.
 *
 *   npm run eval:scribe
 *
 * Each scripted consult goes through the same code as a Pro note on vetnotes.me:
 * `redactPII` (as the editor calls it) then `structureTranscript` (the real prompt, model chain,
 * settings and per-model time limit on Vertex). Only sign-in, the Pro check and the per-user rate
 * limit are skipped. Browser speech-to-text is not part of this: the transcripts are perfect.
 *
 * Needs a Google access token that may call Vertex in the project: `GOOGLE_TOKEN`, or a signed-in
 * `gcloud` (it runs `gcloud auth print-access-token`).
 *
 * Settings (environment):
 *   SCRIBE_EVAL_RUNS          runs per consult (default 3)
 *   SCRIBE_EVAL_PARALLEL=1    send one consult's runs together (default: one at a time)
 *   SCRIBE_EVAL_ONLY          comma-separated consult id prefixes, e.g. C06,C09
 *   SCRIBE_EVAL_MAX_INVENTED  most "not said" findings allowed before the run fails (default 0)
 *   SCRIBE_EVAL_MAX_MISSING   most missing facts allowed (default 0)
 *   SCRIBE_EVAL_MAX_FAILED    most notes that may fail or time out (default 0)
 *   SCRIBE_EVAL_RESCORE       path to an earlier results.json: score those saved notes again with
 *                             today's rules, with no model call (use after changing a rule)
 *
 * Output: eval-results/scribe-truth/<time>-<commit>/report.md and results.json (not committed).
 */
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { structureTranscript } from '$lib/server/soap_structurer';
import { redactPII } from '$lib/utils/redactor';
import { CONSULTS } from '$lib/scribeEval/corpus';
import {
	ownerDetailsSent,
	renderReport,
	scoreNote,
	summarise,
	type RunRecord,
	type ScribeNote
} from '$lib/scribeEval/score';

const num = (name: string, fallback: number) => {
	const v = Number(process.env[name]);
	return process.env[name] !== undefined && Number.isFinite(v) ? v : fallback;
};

const RUNS = num('SCRIBE_EVAL_RUNS', 3);
const PARALLEL = process.env.SCRIBE_EVAL_PARALLEL === '1';
const ONLY = (process.env.SCRIBE_EVAL_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const RESCORE = process.env.SCRIBE_EVAL_RESCORE;

function sh(cmd: string): string {
	return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
}

function gitRef(): string {
	try {
		const sha = sh('git rev-parse --short HEAD');
		const dirty = sh('git status --porcelain -- src') ? '-dirty' : '';
		return `${sha}${dirty}`;
	} catch {
		return 'unknown';
	}
}

let cachedToken: string | undefined;
async function getToken(): Promise<string> {
	cachedToken ??= process.env.GOOGLE_TOKEN || sh('gcloud auth print-access-token');
	return cachedToken;
}

describe('scribe truth check (live model)', () => {
	it('carries every stated fact and adds nothing', async () => {
		const corpus = ONLY.length ? CONSULTS.filter((c) => ONLY.some((p) => c.id.startsWith(p))) : CONSULTS;
		expect(corpus.length, 'no consult matched SCRIBE_EVAL_ONLY').toBeGreaterThan(0);
		const runs: RunRecord[] = [];
		const leaked: Record<string, string[]> = {};
		const saved = RESCORE ? (JSON.parse(readFileSync(RESCORE, 'utf8')) as { ref: string; runs: RunRecord[]; ownerDetailsSent?: Record<string, string[]> }) : null;
		if (!saved) await getToken();

		for (const consult of corpus) {
			if (saved) {
				// What was sent then, as saved; not what today's redactor would send.
				if (saved.ownerDetailsSent?.[consult.id]) leaked[consult.id] = saved.ownerDetailsSent[consult.id];
				for (const r of saved.runs.filter((x) => x.consultId === consult.id)) {
					runs.push({ ...r, score: r.note ? scoreNote(consult, r.note) : null });
				}
				continue;
			}
			const sent = redactPII(consult.transcript);
			leaked[consult.id] = ownerDetailsSent(consult, sent);

			const one = async (run: number): Promise<RunRecord> => {
				const t0 = Date.now();
				try {
					const { note, model } = await structureTranscript(sent, fetch, getToken);
					const scribeNote = note as unknown as ScribeNote;
					return {
						consultId: consult.id,
						run,
						note: scribeNote,
						model,
						ms: Date.now() - t0,
						score: scoreNote(consult, scribeNote)
					};
				} catch (err) {
					return {
						consultId: consult.id,
						run,
						note: null,
						model: null,
						ms: Date.now() - t0,
						error: (err as Error).message,
						score: null
					};
				}
			};

			const indexes = Array.from({ length: RUNS }, (_, i) => i + 1);
			const batch = PARALLEL ? await Promise.all(indexes.map(one)) : [];
			if (!PARALLEL) for (const i of indexes) batch.push(await one(i));
			runs.push(...batch);
			console.log(
				consult.id,
				batch
					.map((r) => (r.score ? `${(r.ms / 1000).toFixed(1)}s miss ${r.score.missing.length} added ${r.score.invented.length}` : `FAILED ${r.error}`))
					.join(' | ')
			);
		}

		expect(runs.length, 'no notes to score (check SCRIBE_EVAL_RUNS, SCRIBE_EVAL_ONLY and the saved file)').toBeGreaterThan(0);
		const ref = saved ? `${saved.ref} (saved notes, scored again)` : gitRef();
		const when = new Date().toISOString();
		const dir = join('eval-results', 'scribe-truth', `${when.replace(/[:.]/g, '-')}-${saved ? 'rescore' : ref}`);
		mkdirSync(dir, { recursive: true });
		const report = renderReport({ ref, when, runsPerConsult: saved ? Math.round(runs.length / corpus.length) : RUNS, ownerDetailsSent: leaked }, runs, corpus);
		const summary = summarise(runs, corpus);
		writeFileSync(join(dir, 'report.md'), report);
		writeFileSync(join(dir, 'results.json'), JSON.stringify({ ref, when, summary, ownerDetailsSent: leaked, runs }, null, 2));
		console.log(`\n${report.split('## Findings by note')[0]}\nFull report: ${dir}/report.md`);

		expect(summary.failures, 'notes that failed or timed out').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_FAILED', 0));
		expect(summary.missingFacts, 'stated facts missing').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_MISSING', 0));
		expect(summary.inventedTotal, 'things in the note that were not said').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_INVENTED', 0));
	});
});
