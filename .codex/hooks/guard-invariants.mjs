#!/usr/bin/env node
// PreToolUse guard for Write/Edit — denies content introducing BrightPath
// invariant violations (exit 2). Composes with god-files-guard.mjs (file
// size). Fails OPEN on internal errors; only denies on a positive match.
//
// Checks NEW content only (the text being written), so pre-existing baseline
// violations don't block unrelated edits — the audit burns those down via the
// registers, while this stops NEW ones.

// INV-MONEY-002 + INV-VERIFY-011/013 — the float-money matcher.
//
// The single regex this replaces made three house-style assumptions, and every
// one of them was a live defect:
//
//  (a) the money root had to START the identifier, so `paymentAmount Float`
//      never matched at all and `totalAmount`/`refundAmount` matched only by
//      accident, through the bare `total` alternative;
//  (b) `\s*:?\s*` cannot cross the `!` / `?` that TypeScript puts BETWEEN the
//      name and the colon, so `amount!: number` — the dominant DTO spelling,
//      51 live backend fields — was silently ALLOWED, while the same field
//      written `amount: number` was denied;
//  (c) the bare `total` root matched `totalPages: number`, and `\w*fee\w*`
//      matches `feeStructureCount: number`. Cardinals and identifiers are not
//      money; a guard that refuses ordinary declarations gets worked around.
//
// The sibling semgrep rule (.claude/semgrep/brightpath-invariants.yml:39-45)
// was widened for (a) and (b) long ago and this hook was never swept, which is
// exactly the instance-only fix INV-VERIFY-013 forbids. The roots below now
// match that rule (plus `salary`, which this hook already guarded), and a
// trailing cardinal/identifier segment is excluded rather than the whole root.
const MONEY_ROOT = '(?:[Aa]mount|[Pp]rice|[Ff]ee|[Bb]alance|[Ss]alary)';
const MONEY_FIELD = new RegExp(
  // `amount!: number` / `unit_price?: Float` (TypeScript) and `amount Float`
  // (Prisma schema). The qualifier slot is optional, never assumed absent.
  `\\b(\\w*${MONEY_ROOT}\\w*)(?:\\s*[!?]?\\s*:\\s*(?:number|Float)\\b|\\s+Float\\b)`,
  'g',
);
// A count, an index or an identifier is not money however it is spelled.
// Matched on the LAST camelCase/snake_case segment so `amountPaid` (which ends
// in the letters "id") stays guarded.
const NON_MONETARY_TAILS = new Set([
  'count', 'counts', 'length', 'size', 'page', 'pages', 'index', 'idx',
  'id', 'ids', 'num', 'number', 'percent', 'percentage', 'rank', 'version',
]);

function tailSegment(identifier) {
  const segments = identifier
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/);
  return (segments[segments.length - 1] ?? '').toLowerCase();
}

// Not exported on purpose: this module reads stdin at import time, so a test
// that imports it would hang. The regression suite drives the real hook as a
// subprocess instead, which is the behaviour that actually ships.
function floatTypedMoneyFields(text) {
  const found = [];
  for (const match of String(text).matchAll(MONEY_FIELD)) {
    const identifier = match[1];
    if (NON_MONETARY_TAILS.has(tailSegment(identifier))) continue;
    if (!found.includes(identifier)) found.push(identifier);
  }
  return found;
}

let raw = '';
try {
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  // The harness supplies an ABSOLUTE file_path, so every `^apps/...` /
  // `^backend/...` anchor below silently never matched and FIVE of the six
  // checks were dead — only the unanchored secret-pattern check ever ran.
  // Normalise to a repo-relative posix path, the way god-files-guard.mjs does
  // (which is why that one actually fires).
  // Repo-relative path, derived by anchoring on a known top-level directory
  // rather than stripping a root prefix.
  //
  // Two bugs this replaces: (1) the original used the ABSOLUTE path directly,
  // so every `^apps/...` / `^backend/...` anchor below never matched and five
  // of the six checks were dead; (2) a bare startsWith(root) strip also matched
  // a SIBLING worktree — /Users/x/BrightPath-edge/... starts with
  // /Users/x/BrightPath — producing the mangled "-edge/backend/src/..." which
  // matches nothing either. Anchoring works from any worktree or checkout name.
  const abs = String(
    input?.tool_input?.file_path ?? input?.tool_input?.filePath ?? '',
  ).replace(/\\/g, '/');
  const m = abs.match(
    /(?:^|\/)((?:backend|apps|packages|supabase|scripts|docs)\/.*)$/,
  );
  const p = m ? m[1] : abs;
  const text = String(
    input?.tool_input?.content ?? input?.tool_input?.new_string ?? '',
  );
  if (!p || !text) process.exit(0);

  const deny = (reason) => {
    console.error(`[guard-invariants] Refusing ${p}: ${reason}`);
    process.exit(2);
  };
  const isTest = /(\.test\.|\.spec\.|_test\.dart|\/tests?\/)/.test(p);
  const isDoc = /(\.md$|\.ya?ml$|\.json$|\.sql$)/.test(p);

  // 1. Hardcoded secret shapes (any file, including docs).
  if (/(sk_live_|sk_test_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC )?PRIVATE KEY|eyJhbGciOi[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,})/.test(text)) {
    deny('hardcoded secret/credential pattern');
  }
  if (isDoc) process.exit(0);

  // 2. supabase.from( in client app source (architectural law #1).
  if (/^apps\/(portal|marketing)\/src\//.test(p) && !isTest &&
      /supabase\.from\(/.test(text) &&
      !text.split('\n').filter(l => /supabase\.from\(/.test(l)).every(l => /^\s*(\/\/|\*|\/\*)/.test(l))) {
    deny('raw supabase.from( in client code — route through the NestJS API');
  }
  // 3. Navigator.push in Flutter lib (go_router only).
  if (/^apps\/flutter\/lib\//.test(p) && /Navigator\.push/.test(text)) {
    deny('Navigator.push — use go_router (context.go/context.push)');
  }
  // 4. Float-typed money in backend source.
  if (/^backend\/(src|prisma)\//.test(p) && !isTest && !/justified:/.test(text)) {
    const moneyFields = floatTypedMoneyFields(text);
    if (moneyFields.length > 0) {
      deny(
        `Float/number-typed monetary field (${moneyFields.join(', ')}) — money ` +
          'is Decimal (add `// justified:` if false positive)',
      );
    }
  }
  // 5. console.log in portal source.
  if (/^apps\/portal\/src\//.test(p) && !isTest && /console\.log\(/.test(text) &&
      !/justified:/.test(text)) {
    deny('console.log in portal source — use the logger (or add `// justified:`)');
  }
  // 6. `as any` without inline justification (TS source).
  if (/^(backend\/src|apps\/portal\/src)\//.test(p) && !isTest &&
      /\bas any\b/.test(text) && !/justified:/.test(text)) {
    deny('`as any` without `// justified:` comment');
  }
  process.exit(0);
} catch {
  process.exit(0);
}
