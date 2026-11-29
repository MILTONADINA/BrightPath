#!/usr/bin/env node
/**
 * PREFLIGHT G0.1 / G0.4: capture a content-addressed candidate input inventory.
 *
 * Records repository, HEAD, tree, branch, the hash of `git ls-files -s`, the
 * hash of every tracked AGENTS.md / CLAUDE.md / .cursorrules, the signed or
 * draft receipts (exact bytes plus Status line), the staged/unstaged/untracked
 * worktree inputs (existing changes) and, given --base, the change since that
 * base (this change). `inventory_sha256` binds all of it.
 *
 * Usage:
 *   node scripts/candidate-input-inventory.mjs [--base <ref>] [--out <file>]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const INSTRUCTION_NAMES = new Set(['AGENTS.md', 'CLAUDE.md', '.cursorrules']);
const RECEIPT_RE =
  /^docs\/product\/(receipts\/[^/]+\.md|owner-decisions\/[^/]*RECEIPT[^/]*\.md)$/;
const STATUS_RE = /^\s*(?:>\s*)?\*{0,2}Status\b/;

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
}

const lines = (text) => text.split('\n').filter((l) => l !== '');

export function buildInventory({ root, base } = {}) {
  if (!root) throw new Error('root is required');
  const head = git(root, ['rev-parse', 'HEAD']).trim();
  const branch = git(root, ['branch', '--show-current']).trim() || null;
  const tracked = lines(git(root, ['ls-files', '-z']).replaceAll('\0', '\n'));
  const instructions = tracked
    .filter((p) => INSTRUCTION_NAMES.has(basename(p)))
    .sort()
    .map((p) => ({ path: p, sha256: sha256(readFileSync(join(root, p))) }));
  const receipts = tracked
    .filter((p) => RECEIPT_RE.test(p))
    .sort()
    .map((p) => {
      const bytes = readFileSync(join(root, p));
      const status = bytes.toString('utf8').split('\n').find((l) => STATUS_RE.test(l));
      return { path: p, sha256: sha256(bytes), status: status ?? null };
    });
  const staged = lines(git(root, ['diff', '--cached', '--name-only'])).sort();
  const unstaged = lines(git(root, ['diff', '--name-only'])).sort();
  const untracked = lines(
    git(root, ['ls-files', '--others', '--exclude-standard']),
  ).sort();
  const inventory = {
    schema: 'brightpath.candidate-input-inventory/1',
    head,
    tree: git(root, ['rev-parse', 'HEAD^{tree}']).trim(),
    branch,
    index_sha256: sha256(git(root, ['ls-files', '-s'])),
    instructions,
    receipts,
    worktree: {
      clean: !staged.length && !unstaged.length && !untracked.length,
      staged,
      unstaged,
      untracked,
    },
    change_since_base: null,
  };
  if (base) {
    const resolved = git(root, ['rev-parse', '--verify', `${base}^{commit}`]).trim();
    inventory.change_since_base = {
      base: resolved,
      paths: lines(git(root, ['diff', '--name-status', `${resolved}..HEAD`])),
    };
  }
  inventory.inventory_sha256 = sha256(JSON.stringify(inventory));
  return inventory;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i === -1 ? undefined : args[i + 1];
  };
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const text = `${JSON.stringify(buildInventory({ root, base: opt('--base') }), null, 2)}\n`;
  if (opt('--out')) writeFileSync(opt('--out'), text);
  else process.stdout.write(text);
}
