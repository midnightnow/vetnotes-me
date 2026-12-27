/** Offline only. No model, token discovery or live fallback. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { CONSULTS } from '$lib/scribeEval/corpus';
import { renderReport, scoreNote, summarise, type RunRecord } from '$lib/scribeEval/score';

const num = (name: string, fallback: number) => {
	const v = Number(process.env[name]);
	return process.env[name] !== undefined && Number.isFinite(v) ? v : fallback;
};

const ONLY = (process.env.SCRIBE_EVAL_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const RESCORE = process.env.SCRIBE_EVAL_RESCORE;

if (!RESCORE) throw new Error('Paid scribe evaluation disabled. Supply SCRIBE_EVAL_RESCORE for offline scoring only.');
vi.stubGlobal('fetch', () => { throw new Error('Network disabled for scribe scoring'); });

describe('scribe truth check (offline)', () => {
	it('carries every stated fact and adds nothing', async () => {
		const saved = JSON.parse(readFileSync(RESCORE, 'utf8')) as {
			ref: string; runs: RunRecord[]; ownerDetailsSent?: Record<string, string[]>;
		};
		const corpus = ONLY.length ? CONSULTS.filter((c) => ONLY.some((p) => c.id.startsWith(p))) : CONSULTS;
		expect(corpus.length).toBeGreaterThan(0);
		const runs: RunRecord[] = [];
		const leaked: Record<string, string[]> = {};
		for (const consult of corpus) {
			const matches = saved.runs.filter((r) => r.consultId === consult.id);
			expect(matches.length, 'No saved runs for ' + consult.id).toBeGreaterThan(0);
			if (saved.ownerDetailsSent?.[consult.id]) leaked[consult.id] = saved.ownerDetailsSent[consult.id];
			for (const r of matches) {
				runs.push({ ...r, score: r.note ? scoreNote(consult, r.note) : null });
			}
		}
		const ref = saved.ref + ' (offline rescore)';
		const when = new Date().toISOString();
		const dir = join('eval-results', 'scribe-truth', `${when.replace(/[:.]/g, '-')}-rescore`);
		mkdirSync(dir, { recursive: true });
		const report = renderReport({ ref, when, runsPerConsult: Math.round(runs.length / corpus.length), ownerDetailsSent: leaked }, runs, corpus);
		const summary = summarise(runs, corpus);
		writeFileSync(join(dir, 'report.md'), report);
		writeFileSync(join(dir, 'results.json'), JSON.stringify({ ref, when, summary, ownerDetailsSent: leaked, runs }, null, 2));
		console.log(`\n${report.split('## Findings by note')[0]}\nFull report: ${dir}/report.md`);

		expect(summary.failures, 'notes that failed or timed out').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_FAILED', 0));
		expect(summary.missingFacts, 'stated facts missing').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_MISSING', 0));
		expect(summary.inventedTotal, 'things in the note that were not said').toBeLessThanOrEqual(num('SCRIBE_EVAL_MAX_INVENTED', 0));
	});
});
