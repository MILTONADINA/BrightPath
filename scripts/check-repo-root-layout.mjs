#!/usr/bin/env node
// INV-VERIFY-158: the reviewed layout is the only tracked-root allowlist.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function reviewedEntries(markdown) {
  const section = markdown
    .replace(/\r\n/g, '\n')
    .split('## Reviewed root entries\n')[1]
    ?.split('\n## ')[0];
  if (!section) throw new Error('missing reviewed root entries table');
  const entries = new Map();
  for (const line of section.split('\n')) {
    if (!/^\|\s*`/.test(line)) continue;
    const match = line.match(
      /^\|\s*`([^`]+)`\s*\|\s*(.*?)\s*\|\s*(KEEP|MOVE|REMOVE)\s*\|\s*(.*?)\s*\|$/
    );
    if (!match) throw new Error('malformed reviewed root entry');
    const [, name, reader, verdict, destination] = match;
    if (name.includes('/') || /\s/.test(name) || name === '.' || name === '..') {
      throw new Error('reviewed root names must be single path components');
    }
    if (entries.has(name)) throw new Error(`duplicate reviewed root entry: ${name}`);
    if (!reader.trim() || !destination.trim()) throw new Error('missing reader or destination');
    entries.set(name, verdict);
  }
  if (entries.size === 0) throw new Error('empty reviewed root entries table');
  if (![...entries.values()].includes('KEEP')) throw new Error('empty KEEP allowlist');
  return entries;
}

export function checkLayout(root) {
  const reviewed = reviewedEntries(
    readFileSync(resolve(root, 'docs/architecture/REPO_LAYOUT.md'), 'utf8')
  );
  const tracked = execFileSync('git', ['ls-files', '--cached', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
  if (tracked.length === 0) throw new Error('empty tracked file inventory');
  const entries = [...new Set(tracked.map((file) => file.split('/')[0]))].sort();
  const problems = entries
    .filter((entry) => reviewed.get(entry) !== 'KEEP')
    .map((entry) => `unreviewed tracked root entry: ${JSON.stringify(entry)}`);
  for (const [entry, verdict] of reviewed) {
    if (verdict === 'KEEP' && !entries.includes(entry)) problems.push(`stale KEEP entry: ${entry}`);
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return entries.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 0 && !(args.length === 2 && args[0] === '--root')) {
      throw new Error('usage: node scripts/check-repo-root-layout.mjs [--root <checkout>]');
    }
    const root =
      args.length === 2 ? resolve(args[1]) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
    console.log(
      `PASS: repository root layout (${checkLayout(root)} tracked entries, all reviewed KEEP)`
    );
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
