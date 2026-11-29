#!/usr/bin/env node
/**
 * Checks that VetNotes' vendored copies of core's .vet library are byte-identical to core.
 * CORE_DIR (required) is a core checkout. Each vendored file starts with a two-line header
 * (line 2 reads `core <sha> ...`); everything after the header must equal core's file.
 * Exit 1, naming the file, on any difference, a missing header, or headers naming different shas.
 *
 * CORE_REF (optional, e.g. `origin/main`): also fail unless the pinned sha is an ancestor of that
 * ref in CORE_DIR. Run it with CORE_REF=origin/main before merging: if the core PR was squash- or
 * rebase-merged, the pinned sha never reaches main and the headers must be re-vendored to a main sha.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORE_DIR = process.env.CORE_DIR;
if (!CORE_DIR) {
  console.error('CORE_DIR is required: point it at a core checkout.');
  process.exit(1);
}

const LIB = 'packages/functions/src/lib/vetRecord';
const NOTE = 'packages/vet-note/src';
const FILES = [
  ...['canonical', 'types', 'validate', 'render', 'body', 'read'].map((n) => ({ ours: `src/lib/vetRecord/${n}.ts`, core: `${LIB}/${n}.ts` })),
  ...['types', 'grammar', 'note'].map((n) => ({ ours: `src/shared/vetNote/${n}.ts`, core: `${NOTE}/${n}.ts` })),
];

const failures = [];
const shas = new Map();
for (const f of FILES) {
  let ours;
  let theirs;
  try {
    ours = readFileSync(f.ours, 'utf8');
  } catch {
    failures.push(`${f.ours}: missing`);
    continue;
  }
  try {
    theirs = readFileSync(join(CORE_DIR, f.core), 'utf8');
  } catch {
    failures.push(`${f.ours}: core file ${f.core} not found under CORE_DIR`);
    continue;
  }
  const lines = ours.split('\n');
  const m = /^\s*core ([0-9a-f]{7,40})\b/.exec(lines[1] ?? '');
  if (!lines[0].startsWith('/* VENDORED') || !m) {
    failures.push(`${f.ours}: header missing or malformed (line 1 must start "/* VENDORED", line 2 "core <sha>")`);
    continue;
  }
  shas.set(f.ours, m[1]);
  if (lines.slice(2).join('\n') !== theirs) failures.push(`${f.ours}: differs from ${f.core}`);
}
if (new Set(shas.values()).size > 1) {
  failures.push(`headers name different shas: ${[...shas].map(([k, v]) => `${k}=${v}`).join(', ')}`);
}

const CORE_REF = process.env.CORE_REF;
const pinned = [...new Set(shas.values())][0];
if (CORE_REF && pinned) {
  const ref = spawnSync('git', ['-C', CORE_DIR, 'rev-parse', '--verify', '--quiet', `${CORE_REF}^{commit}`], { encoding: 'utf8' });
  if (ref.status !== 0) {
    failures.push(`CORE_REF ${CORE_REF} is not a commit in CORE_DIR`);
  } else {
    const anc = spawnSync('git', ['-C', CORE_DIR, 'merge-base', '--is-ancestor', pinned, ref.stdout.trim()], { encoding: 'utf8' });
    if (anc.status !== 0) {
      failures.push(`pinned core ${pinned} is not reachable from CORE_REF ${CORE_REF}: re-vendor the headers to a sha on ${CORE_REF}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`vendored files match core (${FILES.length} files, core ${pinned}${CORE_REF ? `, reachable from ${CORE_REF}` : ''})`);
