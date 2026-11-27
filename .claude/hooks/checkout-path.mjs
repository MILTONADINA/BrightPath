import { resolve, sep, posix } from 'node:path';

const CHECKOUT_ANCHOR =
  /^(.*)[\\/]((?:backend|apps|packages|supabase|scripts|docs)[\\/].*)$/;

function toPosix(value) {
  return value.split(sep).join(posix.sep).replaceAll('\\', '/');
}

/**
 * Resolve an absolute edited path to the checkout that owns it.
 *
 * The greedy root capture deliberately selects the final known top-level
 * directory. That works for the primary checkout, sibling clones and
 * `.claude/worktrees/<name>` without assuming process.cwd() is the repo root.
 */
export function checkoutPath(filePath) {
  const absolute = resolve(String(filePath));
  const match = absolute.match(CHECKOUT_ANCHOR);
  if (!match) return null;
  return {
    repoRoot: resolve(match[1]),
    relative: toPosix(match[2]),
  };
}
