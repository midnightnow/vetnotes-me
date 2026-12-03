// @vitest-environment node
/**
 * The drift check's CORE_REF gate (fix wave). The vendored headers pin a core sha; if that sha
 * never reaches core main (a squash or rebase merge of the core PR), the drift check can only be
 * reproduced against a dead branch. With CORE_REF set, the check also fails unless the pinned sha
 * is an ancestor of CORE_REF in CORE_DIR. Hermetic: a throwaway git repo holds core's files,
 * rebuilt from our vendored copies minus their two-line header.
 */
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const PAIRS: Array<[string, string]> = [
  ...['canonical', 'types', 'validate', 'render', 'body', 'read'].map(
    (n) => [`src/lib/vetRecord/${n}.ts`, `packages/functions/src/lib/vetRecord/${n}.ts`] as [string, string],
  ),
  ...['types', 'grammar', 'note'].map((n) => [`src/shared/vetNote/${n}.ts`, `packages/vet-note/src/${n}.ts`] as [string, string]),
];

const core = mkdtempSync(join(tmpdir(), 'vetcore-'));
const git = (...args: string[]) => execFileSync('git', ['-C', core, ...args], { stdio: 'pipe' }).toString().trim();
git('init', '-q', '-b', 'main');
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'test');
for (const [ours, theirs] of PAIRS) {
  mkdirSync(dirname(join(core, theirs)), { recursive: true });
  writeFileSync(join(core, theirs), readFileSync(ours, 'utf8').split('\n').slice(2).join('\n'));
}
git('add', '-A');
git('commit', '-q', '-m', 'core');
afterAll(() => rmSync(core, { recursive: true, force: true }));

const run = (env: Record<string, string>) =>
  spawnSync('node', ['scripts/check-vetrecord-vendored.mjs'], { env: { ...process.env, CORE_DIR: core, ...env }, encoding: 'utf8' });

describe('vendored check CORE_REF gate', () => {
  it('without CORE_REF, matching bytes pass as before', () => {
    expect(run({ CORE_REF: '' }).status).toBe(0);
  });

  it('fails when the pinned sha is not reachable from CORE_REF', () => {
    // The pinned sha does not exist in this throwaway repo, as after a squash merge.
    const out = run({ CORE_REF: 'main' });
    expect(out.status).toBe(1);
    expect(out.stderr).toMatch(/is not reachable from CORE_REF main/);
  });

  it('fails plainly when CORE_REF names no ref', () => {
    const out = run({ CORE_REF: 'no-such-ref' });
    expect(out.status).toBe(1);
    expect(out.stderr).toMatch(/CORE_REF no-such-ref/);
  });
});

describe('vendored check CORE_REF gate against a real core checkout', () => {
  const REAL = process.env.CORE_DIR;
  it.skipIf(!REAL)('passes when CORE_REF is the checkout HEAD that the headers pin', () => {
    const out = spawnSync('node', ['scripts/check-vetrecord-vendored.mjs'], {
      env: { ...process.env, CORE_DIR: REAL, CORE_REF: 'HEAD' },
      encoding: 'utf8',
    });
    expect(out.stderr).toBe('');
    expect(out.status).toBe(0);
  });
});
