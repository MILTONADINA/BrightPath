/**
 * Fake-empty-state scanner (F-027).
 *
 * Flags page components that (a) consume a data-fetching query hook,
 * (b) render an empty-state ("No X" / "not found" copy or an EmptyState
 * component), yet (c) contain ZERO error/isError references — so a failed
 * query renders the same UI as a genuinely empty result.
 *
 * Usage: node scripts/fakeempty.mjs   (run from apps/portal)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGES = join(ROOT, 'src', 'pages');

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else if (extname(p) === '.tsx') out.push(p);
  }
  return out;
}

// A data-fetching query whose `data` is destructured for render.
const usesQuery = (t) =>
  /useQuery\s*\(/.test(t) && /const\s*\{[^}]*\bdata\b[^}]*\}\s*=\s*use\w*Query?\s*\(/.test(t);
const hasEmptyCopy = (t) =>
  /No [A-Za-z]/.test(t) ||
  /not found/i.test(t) ||
  /<EmptyState/.test(t) ||
  /No results/i.test(t);
// Any reference to a query error / isError, or rendering a shared error state.
// We treat the page as "handles errors" if it references an `error`/`isError`
// binding anywhere (destructured from a query or used in render) or renders an
// ErrorState component. This mirrors runtime behaviour: such a page can branch
// on failure rather than silently showing the empty state.
const hasErrorHandling = (t) =>
  /\bisError\b/.test(t) ||
  /\berror\b/.test(t) ||
  /<ErrorState\b/.test(t) ||
  /<NetworkErrorState\b/.test(t);

const offenders = [];
for (const file of walk(PAGES)) {
  const txt = readFileSync(file, 'utf8');
  if (usesQuery(txt) && hasEmptyCopy(txt) && !hasErrorHandling(txt)) {
    offenders.push(file.replace(ROOT, '').replace(/\\/g, '/'));
  }
}

offenders.sort();
for (const f of offenders) console.log(`FAKE-EMPTY ${f}`);
console.log(`\npages with query + empty-state + zero error handling: ${offenders.length}`);
