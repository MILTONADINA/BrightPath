// Root `prepare` entry point: bind Git to the tracked `.husky` hook directory
// (INV-VERIFY-018) in a real checkout, and do nothing in a tree that is not one.
//
// Why this is a file and not `git config core.hooksPath .husky` inline: a
// deployment build installs from an exported tree with no `.git` (Vercel applies
// the root `.vercelignore`, which removes `.git/`). There the bare command exits
// 128 ("not in a git directory"), `pnpm install` fails, and every portal and
// marketing build stops before it starts.
//
// Why it lives in `.husky/` and not `scripts/`: `.vercelignore` also removes
// every `scripts/` directory from the build tree, so a guard kept there would
// replace exit 128 with a module-not-found failure.
//
// Decision rule — presence of `.git` at THIS package root, nothing softer:
//   - no `.git` entry here  -> not a checkout; report the skip and exit 0. This
//     also keeps an exported copy nested inside some other repository from
//     rewriting that outer repository's hook path.
//   - `.git` entry here     -> a checkout (directory, or the gitfile of a linked
//     worktree/submodule). The hook path MUST be set: a missing `git` binary, a
//     failed write, or a read-back mismatch exits non-zero so an install can
//     never report success with the staged-secret hook unbound.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOKS_PATH = '.husky';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function git(args) {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8' });
}

function fail(message, result) {
  const detail = result?.error?.message ?? result?.stderr?.trim() ?? '';
  console.error(`git hooks: FAIL: ${message}${detail ? ` (${detail})` : ''}`);
  process.exit(1);
}

if (!existsSync(join(root, '.git'))) {
  console.log(`git hooks: skipped, ${root} has no .git entry (not a checkout)`);
  process.exit(0);
}

const set = git(['config', 'core.hooksPath', HOOKS_PATH]);
if (set.error || set.status !== 0) {
  fail(`could not set core.hooksPath in the checkout at ${root}`, set);
}

const readBack = git(['config', '--get', 'core.hooksPath']);
if (readBack.error || readBack.status !== 0 || readBack.stdout.trim() !== HOOKS_PATH) {
  fail(`core.hooksPath did not read back as ${HOOKS_PATH} in the checkout at ${root}`, readBack);
}

console.log(`git hooks: core.hooksPath=${HOOKS_PATH}`);
