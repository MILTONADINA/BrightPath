#!/usr/bin/env node
// PostToolUse advisor: after an edit to backend module source, runs jest on the
// edited file's MODULE DIRECTORY (not just the file's own spec). Rationale —
// recurring failure class across audit rounds (R59, R74): changing a service's
// write mechanism (e.g. .update() -> $executeRaw) breaks a SIBLING spec file in
// the same module (library-borrowings.service.ts edit broke library.service.spec.ts),
// which otherwise only surfaces in the full Docker run minutes later.
// Quiet on success, prints trimmed failures. Advisory only, never blocks.

import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { checkoutPath } from './checkout-path.mjs';


function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0).toString('utf8'));
  } catch {
    return; // fail open
  }
  const file = input?.tool_input?.file_path;
  if (!file) return;
  const checkout = checkoutPath(file);
  if (!checkout) return;
  const rel = checkout.relative;
  if (!rel.startsWith('backend/src/')) return;
  if (!/\.ts$/.test(rel) || /\.(spec|test|d)\.ts$/.test(rel)) return;

  // Module dir relative to backend/ (jest runs with cwd=backend). Never run on
  // src/ itself — that would be the whole suite.
  const modDir = dirname(rel).replaceAll('\\', '/').slice('backend/'.length);
  if (modDir === 'src' || !modDir.startsWith('src/')) return;

  const res = spawnSync(
    'npx',
    ['jest', modDir, '--silent', '--passWithNoTests', '--maxWorkers=2'],
    { cwd: resolve(checkout.repoRoot, 'backend'), encoding: 'utf8', timeout: 40000 },
  );
  if (res.status === 0) return; // green — stay quiet

  const out = `${res.stderr || ''}\n${res.stdout || ''}`;
  // Trim to the signal: failing test names + the summary line.
  const lines = out
    .split('\n')
    .filter((l) => /● |✕ |Tests:|Test Suites:|Cannot find|is not a function/.test(l))
    .slice(0, 20);
  console.log(
    `module specs FAILING after edit to ${rel} (ran: jest ${modDir}) — sibling-spec drift?\n${lines.join('\n')}`,
  );
}

main();
