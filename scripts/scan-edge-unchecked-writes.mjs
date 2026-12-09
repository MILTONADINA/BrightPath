#!/usr/bin/env node
/**
 * INV-CONC-003 — every edge-function write whose loss would leave money, auth,
 * entitlement or notification state inconsistent MUST inspect `{ error }`.
 *
 * supabase-js RESOLVES with `{ error }` and never throws, so `await
 * supabase.from('payments').update(...)` swallows a failed write in total
 * silence: the handler returns 200, the caller believes the money moved, and
 * nothing reconciles it. Hand review has closed this class repeatedly (34 edge
 * findings in one round alone) and it keeps coming back, because nothing
 * mechanically forbids it. This is that mechanism.
 *
 * The scanner is deliberately conservative — a verdict other than UNCHECKED is
 * only reached on positive evidence that something can observe the failure:
 *
 *   CHECKED   destructures `error`, projects `.error`, or binds the result to a
 *             name that is later inspected / handed to a predicate
 *   PORT      the call is a concise-arrow body handed to a helper that inspects
 *             the result (`insertPending: (row) => supabase.from(t).insert(row)`)
 *   RETURNED  handed back to the caller
 *   BUILDER   not awaited here; it is a PostgREST builder resolved at a later
 *             await, which is where the error is destructured
 *
 * Every one of those four exists because a real site in this repo used it, and
 * an earlier draft of this scanner reported it as a defect. A pattern that
 * cannot distinguish delegation from discard produces noise, and a gate that
 * cries wolf gets weakened — which is the failure this file is meant to prevent.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { runGuardRemovalSelftest } from './revert-proof-fixture.mjs';
import { compareScalarDebt, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

const BASELINE = 'scripts/.edge-unchecked-writes-baseline';
const update = process.argv.includes('--update');

/**
 * Blank out comments and string/template literals so their contents can never
 * be mistaken for code. Length is preserved, so every index stays valid.
 */
function blank(src) {
  const out = src.split('');
  let i = 0;
  let mode = null;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (mode === null) {
      if (c === '/' && d === '/') { mode = 'line'; out[i] = out[i + 1] = ' '; i += 2; continue; }
      if (c === '/' && d === '*') { mode = 'block'; out[i] = out[i + 1] = ' '; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { mode = 'str'; quote = c; i += 1; continue; }
      i += 1;
      continue;
    }
    if (mode === 'line') { if (c === '\n') mode = null; else out[i] = ' '; i += 1; continue; }
    if (mode === 'block') {
      if (c === '*' && d === '/') { out[i] = out[i + 1] = ' '; mode = null; i += 2; continue; }
      if (c !== '\n') out[i] = ' ';
      i += 1;
      continue;
    }
    if (c === '\\') { out[i] = ' '; out[i + 1] = ' '; i += 2; continue; }
    if (c === quote) { mode = null; quote = null; i += 1; continue; }
    if (c !== '\n') out[i] = ' ';
    i += 1;
  }
  return out.join('');
}

/**
 * Start of the statement containing `at`. A `}` immediately followed by `=` is a
 * destructuring PATTERN, not a block end — stepping over it to its matching `{`
 * is what keeps `const { data, error } = await ...` inside the prefix. Treating
 * it as a boundary made the first draft report checked=0 in a corpus holding 37
 * such destructures.
 */
function statementStart(code, at) {
  let s = at;
  while (s > 0) {
    const ch = code[s - 1];
    if (ch === ';') return s;
    if (ch === '}') {
      if (!/^\s*=[^=]/.test(code.slice(s))) return s;
      let depth = 0;
      let j = s - 1;
      for (; j >= 0; j -= 1) {
        if (code[j] === '}') depth += 1;
        else if (code[j] === '{') { depth -= 1; if (depth === 0) break; }
      }
      if (j < 0) return s;
      s = j;
      continue;
    }
    if (ch === '{') return s;
    s -= 1;
  }
  return 0;
}

/**
 * Text from the call to the end of its enclosing top-level function. A fixed
 * character window is wrong: `store-integration-credentials` binds `result` in a
 * switch case and inspects it 132 lines later, past any reasonable window.
 */
function functionScope(code, at) {
  const openFunctions = [];
  const braces = [];
  for (let index = 0; index < at; index += 1) {
    if (code[index] === '{') braces.push(index);
    if (code[index] === '}') braces.pop();
  }
  for (const open of braces) {
    const leading = code.slice(Math.max(0, open - 240), open);
    if (
      /(?:=>|\bfunction(?:\s+[A-Za-z_$][\w$]*)?\s*\([^)]*\))\s*$/.test(
        leading,
      )
    ) {
      openFunctions.push(open);
    }
  }
  const functionOpen = openFunctions.at(-1);
  if (functionOpen !== undefined) {
    let depth = 0;
    for (let index = functionOpen; index < code.length; index += 1) {
      if (code[index] === '{') depth += 1;
      if (code[index] === '}') {
        depth -= 1;
        if (depth === 0) return code.slice(at, index);
      }
    }
  }
  const rest = code.slice(at);
  const end = rest.search(
    /\n(?:export\b|function\b|async function\b|const\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|Deno\.serve|serve\()/,
  );
  return end > 0 ? rest.slice(0, end) : rest;
}

const POLICY_FUNCTION =
  '(?:(?:assert|ensure|require|check|handle|inspect|throw|raise|fail|verify|validate|confirm)[A-Za-z0-9_$]*|[A-Za-z_$][A-Za-z0-9_$]*(?:Confirmed|Succeeded|Accepted|Valid))';

const DELEGATED_WRITE_PORTS = [
  {
    source: 'supabase/functions/_shared/identifier-rate-limit.ts',
    label: 'insert',
    verb: 'insert',
    proofs: [
      {
        file: 'supabase/functions/_shared/identifier-serialization.ts',
        contains: ['let inserted = await store.insert(row);'],
        counts: [['if (!inserted.error) return true;', 2]],
      },
    ],
  },
  {
    source: 'supabase/functions/_shared/identifier-rate-limit.ts',
    label: 'deleteExpired',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/_shared/identifier-serialization.ts',
        contains: [
          'const reclaimed = await store.deleteExpired(',
          'if (reclaimed.error) {',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/_shared/identifier-rate-limit.ts',
    label: 'release',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/_shared/identifier-serialization.ts',
        contains: [
          'const released = await options.store.release(key, ownerPath);',
          'if (released.error || !released.data || released.data.length !== 1)',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/_shared/identifier-rate-limit.ts',
    label: 'incrementCounter',
    verb: 'rpc',
    proofs: [
      {
        file: 'supabase/functions/_shared/identifier-rate-limit.ts',
        contains: [
          'const result = await store.incrementCounter({',
          'if (result.error) {',
          'const rollback = await store.incrementCounter({',
          'if (rollback.error) {',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/_shared/identifier-rate-limit.ts',
    label: 'deleteCountersBefore',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/_shared/identifier-rate-limit.ts',
        contains: [
          'const cleanup = await options.store.deleteCountersBefore({',
          'if (cleanup.error) {',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/_shared/provisioning-rollback.ts',
    label: 'scopedDelete',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/_shared/provisioning-rollback.ts',
        contains: [
          'const result = await step.run();',
          'if (result?.error) failures.push(step.name);',
        ],
      },
    ],
  },
  ...['handoff', 'retire'].map((label) => ({
    source: 'supabase/functions/create-stripe-payment-intent/index.ts',
    label,
    verb: 'update',
    proofs: [
      {
        file:
          'supabase/functions/create-stripe-payment-intent/subscription-collection-lifecycle.ts',
        contains: [
          `const result = await store.${label}(`,
          'requireExactSubscriptionReservationWrite(',
        ],
      },
      {
        file:
          'supabase/functions/_shared/subscription-collection-reservation.ts',
        contains: [
          'result.error || result.data?.length !== 1 ||',
          'throw new SubscriptionCollectionReservationError(',
        ],
      },
    ],
  })),
  ...[
    'supabase/functions/initiate-airtel-payment/index.ts',
    'supabase/functions/initiate-mpesa-payment/index.ts',
    'supabase/functions/initiate-mtn-payment/index.ts',
  ].map((source) => ({
    source,
    label: 'insertPending',
    verb: 'insert',
    proofs: [
      {
        file:
          'supabase/functions/_shared/subscription-collection-reservation.ts',
        contains: [
          'const result = await options.insertPending(row);',
          'result.error || !result.data?.id ||',
        ],
      },
    ],
  })),
  ...[
    ['updateReservation', 'update'],
    ['insertAlias', 'insert'],
  ].map(([label, verb]) => ({
    source: 'supabase/functions/initiate-mpesa-payment/index.ts',
    label,
    verb,
    proofs: [
      {
        file: 'supabase/functions/_shared/mpesa-reference-handoff.ts',
        contains:
          label === 'updateReservation'
            ? [
                'const firstWrite = await options.updateReservation();',
                '!firstWrite.error && firstWrite.data?.length === 1',
              ]
            : [
                'const aliasWrite = await options.insertAlias(alias);',
                'if (aliasWrite.error || !insertedAlias) {',
              ],
      },
    ],
  })),
  {
    source: 'supabase/functions/mpesa-webhook/index.ts',
    label: 'updateLocalReservation',
    verb: 'update',
    proofs: [
      {
        file: 'supabase/functions/_shared/mpesa-reference-handoff.ts',
        contains: [
          'const write = await options.updateLocalReservation(identity);',
          '!write.error && write.data?.length === 1',
          'const recovery = await options.readMappedReservation();',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/send-email-otp/index.ts',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/send-email-otp/integrity.ts',
        contains: [
          'const result = await remove();',
          'return !result.error && result.data?.length === 1;',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/webauthn-verify-auth/index.ts',
    verb: 'update',
    proofs: [
      {
        file: 'supabase/functions/webauthn-verify-auth/index.ts',
        contains: [
          'const { data: updated, error: updErr } = counterUpdate;',
          'if (updErr) {',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/webauthn-verify/index.ts',
    label: 'insertCredential',
    verb: 'insert',
    proofs: [
      {
        file: 'supabase/functions/webauthn-verify/index.ts',
        contains: [
          'const { error: credError } = credentialInsert;',
          'if (credError) {',
        ],
      },
    ],
  },
  {
    source: 'supabase/functions/webauthn-verify/index.ts',
    verb: 'delete',
    proofs: [
      {
        file: 'supabase/functions/_shared/webauthn-challenge-consumption.ts',
        contains: [
          'const result = await consume();',
          'if (result.error) {',
          'if (result.data?.length !== 1) {',
        ],
      },
    ],
  },
];

function normalizeProofText(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function countOccurrences(text, needle) {
  let count = 0;
  let offset = 0;
  while ((offset = text.indexOf(needle, offset)) !== -1) {
    count += 1;
    offset += needle.length;
  }
  return count;
}

function nearestArrowLabel(source, at) {
  const leading = source.slice(Math.max(0, at - 2000), at);
  const labels = [];
  const patterns = [
    /\b([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[^=]+)?=>/g,
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[^=]+)?=>/g,
  ];
  for (const pattern of patterns) {
    for (const match of leading.matchAll(pattern)) {
      labels.push({ label: match[1], at: match.index });
    }
  }
  return labels.sort((left, right) => left.at - right.at).at(-1)?.label;
}

function verifiedDelegatedPort(file, source, at, verb) {
  const label = nearestArrowLabel(source, at);
  const contract = DELEGATED_WRITE_PORTS.find(
    (item) =>
      item.source === file &&
      item.verb === verb &&
      (item.label === undefined || item.label === label),
  );
  if (!contract) return false;
  return contract.proofs.every((proof) => {
    let proofText;
    try {
      proofText = normalizeProofText(readFileSync(proof.file, 'utf8'));
    } catch {
      return false;
    }
    if (
      !(proof.contains ?? []).every((needle) =>
        proofText.includes(normalizeProofText(needle)),
      )
    ) {
      return false;
    }
    return (proof.counts ?? []).every(
      ([needle, expected]) =>
        countOccurrences(proofText, normalizeProofText(needle)) === expected,
    );
  });
}

/** Bound local name for an `error` property in a result destructure. */
function destructuredErrorName(prefix) {
  const match = prefix.match(/\{([^{}]*)\}\s*=\s*(?:await\s+)?[\s\S]*$/);
  if (!match) return null;
  for (const property of match[1].split(',')) {
    const binding = property.match(
      /^\s*error(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=\s*[\s\S]+)?\s*$/,
    );
    if (binding) return binding[1] ?? 'error';
  }
  return null;
}

/**
 * Positive evidence that a resolved error value affects control flow or is
 * propagated. Merely binding `{ error }` is not handling it: deleting the only
 * `if (error) throw ...` used to leave this detector green (INV-VERIFY-014).
 */
function errorIsHandled(code, afterStatementAt, name) {
  const scope = functionScope(code, afterStatementAt);
  const escaped = name.replace(/\$/g, '\\$');
  const token = `\\b${escaped}\\b`;
  return [
    new RegExp(`\\bif\\s*\\([^)]*${token}`),
    new RegExp(`\\bswitch\\s*\\(\\s*${token}`),
    new RegExp(`\\b(?:throw|return)\\b[^;]*${token}`),
    new RegExp(`${token}\\s*(?:&&|\\|\\||\\?|===|!==|==|!=)`),
    new RegExp(`(?:===|!==|==|!=)\\s*${token}`),
    new RegExp(`\\b${POLICY_FUNCTION}\\s*\\([^;]*${token}`, 'i'),
  ].some((pattern) => pattern.test(scope));
}

function classify(code, at, prefix) {
  const stmtEnd = code.indexOf(';', at);
  const statement = prefix + code.slice(at, stmtEnd === -1 ? at + 400 : stmtEnd);

  // A concise arrow is a port only when it explicitly projects `.error` to its
  // caller. Merely seeing `=>` says nothing: Promise.all/map and queueMicrotask
  // can discard the same resolved write result completely.
  const leading = code.slice(Math.max(0, at - 300), at);
  const inConciseArrow =
    /=>/.test(prefix) || /=>\s*\(\s*\{[^{}]*$/.test(leading);
  const statementTail = code.slice(at, stmtEnd === -1 ? at + 400 : stmtEnd);
  if (inConciseArrow && /\)\s*\.\s*error\b/.test(statementTail)) {
    return ['PORT', 'concise-arrow port explicitly projects the error result'];
  }

  const errorName = destructuredErrorName(prefix);
  if (errorName) {
    return errorIsHandled(code, stmtEnd === -1 ? at + 400 : stmtEnd + 1, errorName)
      ? ['CHECKED', `destructured \`${errorName}\` affects control flow`]
      : ['UNCHECKED', `destructured \`${errorName}\`, but never inspected it`];
  }
  if (/\)\s*\.\s*error\b/.test(statement)) {
    const projectedInControlFlow =
      /\b(?:if|while|switch)\s*\(/.test(prefix) ||
      /\b(?:throw|return)\b/.test(prefix);
    if (projectedInControlFlow) {
      return ['CHECKED', 'the projected .error affects control flow'];
    }
    return ['UNCHECKED', 'projected .error without inspecting or propagating it'];
  }
  if (/\breturn\b/.test(prefix)) return ['RETURNED', 'returned to the caller'];

  const policyWrapped = new RegExp(
    `\\b${POLICY_FUNCTION}\\s*\\([^;]*$`,
    'i',
  ).test(prefix);
  if (policyWrapped) {
    return ['CHECKED', 'resolved result is handed directly to a policy function'];
  }

  const bound = prefix.match(/(?:\b(?:const|let|var)\s+)?([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?[^=]*$/);
  const awaited = /\bawait\b/.test(prefix);
  if (!bound || bound[1] === 'await') {
    return awaited
      ? ['UNCHECKED', 'awaited as a bare statement; the result is discarded']
      : ['UNCHECKED', 'the result is not bound to anything'];
  }

  const name = bound[1].replace(/\$/g, '\\$');
  const after = functionScope(code, at);
  const inspected =
    // `.error` may be reached through a cast or an optional chain, so allow a
    // short span rather than demanding `name.error` adjacency:
    // `(result as { error?: unknown })?.error`.
    new RegExp(`\\b${name}\\b[^;\\n]{0,90}?\\.\\s*error\\b`).test(after) ||
    new RegExp(`\\{[^{}]*\\berror\\b[^{}]*\\}\\s*=\\s*${name}\\b`).test(after) ||
    new RegExp(
      `\\b${POLICY_FUNCTION}\\s*\\(\\s*${name}\\s*[,)]`,
      'i',
    ).test(after) ||
    new RegExp(`\\breturn\\b[^;]*\\b${name}\\b`).test(after);

  if (inspected) return ['CHECKED', `\`${bound[1]}\` is inspected`];
  if (!awaited) {
    // A PostgREST builder is inert until awaited; the await that resolves it is
    // where `{ error }` gets destructured.
    // Resolution may be a destructured await, or an await inside a thunk handed
    // to a helper that inspects the result
    // (`async () => await cooldownUpdate.select("id")`).
    const resolved =
      /\{[^{}]*\berror\b[^{}]*\}\s*=\s*await\b/.test(after) ||
      new RegExp(`\\bawait\\b[^;\\n]{0,80}\\b${name}\\b`).test(after);
    return resolved
      ? ['BUILDER', `\`${bound[1]}\` is a builder resolved at a later checked await`]
      : ['UNCHECKED', `\`${bound[1]}\` is a builder that is never awaited`];
  }
  return ['UNCHECKED', `bound to \`${bound[1]}\`, which is never inspected for error`];
}

/**
 * A DEPLOYABLE edge source, as opposed to a test or a type declaration.
 *
 * The first draft excluded any path whose name merely CONTAINED "test", which
 * is a substring of twelve shipped sources: every "Test connection" integration
 * endpoint the portal calls (`test-mpesa-connection`, `test-stripe-connection`,
 * `test-sms-connection`, `test-email-connection`, `test-whatsapp-connection`),
 * the shared `_shared/test-connection-auth.ts` authoriser, the mobile-money
 * notification test client, `cleanup-test-users` and `seed-production-test-data`.
 * Those deploy and write to the database like any other function, so a scanner
 * that skips them by NAME reports a clean 0 over code it never opened — and any
 * future endpoint under a `test-*` directory would be exempt from the gate for
 * free. Only a real test SUFFIX (or a `__tests__` directory) is a test.
 */
export function isEdgeSourceFile(path) {
  if (!path.endsWith('.ts')) return false;
  if (path.endsWith('.d.ts')) return false;
  if (/(?:^|\/)__tests__\//.test(path)) return false;
  if (/[._-]test\.ts$/.test(path)) return false;
  if (/[._-]spec\.ts$/.test(path)) return false;
  return true;
}

/**
 * Scalar baselines in this repo carry reviewed provenance comments
 * (`.semgrep-baseline`, `apps/portal/.vacuous-test-baseline`). A parser that
 * demands digits-only turns that convention into an unreadable baseline, and a
 * parser that shrugs turns it into an unbounded allowance — so: comments are
 * skipped, and EXACTLY ONE numeric record must remain.
 */
export function parseScalarBaseline(text) {
  const records = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) {
    throw new Error('expected exactly one numeric baseline record');
  }
  return Number(records[0]);
}

export function listEdgeSources() {
  return execSync("find supabase/functions -name '*.ts'", {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  })
    .trim()
    .split('\n')
    .filter(Boolean)
    .filter(isEdgeSourceFile)
    .sort();
}

/**
 * Local PostgREST table builders. Supabase permits a table handle to be
 * created once and consumed by a later statement; requiring `.from(` in the
 * write statement itself makes that ordinary spelling invisible.
 */
function tableBuilderNames(code) {
  const names = new Set();
  const declaration = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]*?\.from\s*\(/g;
  for (const match of code.matchAll(declaration)) names.add(match[1]);
  return names;
}

export function scanFile(file, source) {
  const code = blank(source);
  const rows = [];
  const builders = tableBuilderNames(code);
  for (const m of code.matchAll(/\.(insert|upsert|update|delete|rpc)\s*\(/g)) {
    const at = m.index;
    const prefix = code.slice(statementStart(code, at), at);
    // Only supabase call chains. `.rpc(` is always the client; the rest must be
    // reached through `.from(` so Array/Map/Set methods of the same name are not
    // mistaken for table writes.
    const builderReceiver = [...builders].some((name) => {
      const escaped = name.replace(/[$]/g, '\\$&');
      return new RegExp(`(?:^|[^A-Za-z0-9_$])${escaped}\\s*$`).test(prefix);
    });
    if (m[1] !== 'rpc' && !/\.from\s*\(/.test(prefix) && !builderReceiver) continue;
    let [verdict, why] = classify(code, at, prefix);
    if (
      verdict === 'UNCHECKED' &&
      verifiedDelegatedPort(file, source, at, m[1])
    ) {
      verdict = 'PORT';
      why = 'delegated callback has a mutation-sensitive policy binding';
    }
    rows.push({ file, line: code.slice(0, at).split('\n').length, verb: m[1], verdict, why });
  }
  return rows;
}

export function scanEdgeSources(files = listEdgeSources()) {
  return files.flatMap((file) => scanFile(file, readFileSync(file, 'utf8')));
}

/**
 * In-gate mutation proof (INV-VERIFY-001, gate [86]). Each case is written as a
 * real TypeScript file into a fresh temp directory, read back and scanned
 * through the same `scanFile` the gate uses. Every hostile shape MUST yield an
 * UNCHECKED row; every correctly checked shape MUST yield its exact verdict and
 * nothing UNCHECKED; non-Supabase look-alikes MUST yield no write row at all.
 * A misclassification in either direction fails the run.
 */
const SELFTEST_CASES = [
  // ── hostile: supabase-js resolves { error }, so each of these loses a failure.
  ['bare awaited insert', 'UNCHECKED',
    "await supabase.from('payments').insert(row);"],
  ['bare awaited update', 'UNCHECKED',
    "await supabase.from('payments').update({ status: 'paid' }).eq('id', id);"],
  ['bare awaited upsert', 'UNCHECKED',
    "await supabase.from('entitlements').upsert(row, { onConflict: 'id' });"],
  ['bare awaited delete', 'UNCHECKED',
    "await supabase.from('sessions').delete().eq('user_id', userId);"],
  ['bare awaited rpc', 'UNCHECKED',
    "await supabase.rpc('settle_payment', { p_id: id });"],
  ['non-awaited write expression', 'UNCHECKED',
    "supabase.from('audit_log').insert(row);"],
  ['destructured data without error', 'UNCHECKED',
    "const { data } = await supabase.from('payments').insert(row).select('id');\n  return data;"],
  ['destructured error never inspected', 'UNCHECKED',
    "const { data, error } = await supabase.from('payments').update(patch).eq('id', id);\n  console.log(data);"],
  ['error inspected only inside a comment', 'UNCHECKED',
    "const { error } = await supabase.rpc('grant_entitlement', args);\n  // if (error) throw error;"],
  ['awaited result bound and discarded', 'UNCHECKED',
    "const result = await supabase.from('payments').insert(row);\n  console.log('done');"],
  ['projected .error assigned but never inspected', 'UNCHECKED',
    "const failure = (await supabase.from('payments').insert(row)).error;\n  console.log('done');"],
  ['builder that is never awaited', 'UNCHECKED',
    "const pending = supabase.from('payments').update(patch).eq('id', id);\n  console.log('queued');"],
  ['writes discarded through Promise.all', 'UNCHECKED',
    "await Promise.all(rows.map((r) => supabase.from('payments').insert(r)));"],
  ['write through a hoisted table handle', 'UNCHECKED',
    "const payments = supabase.from('payments');\n  await payments.insert(row);"],
  // ── accepted: positive evidence that the failure is observed.
  ['destructured error drives control flow', 'CHECKED',
    "const { error } = await supabase.from('payments').insert(row);\n  if (error) throw error;"],
  ['renamed destructured error is returned', 'CHECKED',
    "const { error: insertError } = await supabase.from('payments').upsert(row);\n  if (insertError) return new Response('fail', { status: 500 });"],
  ['bound result has .error inspected', 'CHECKED',
    "const res = await supabase.rpc('settle_payment', args);\n  if (res.error) throw res.error;"],
  ['projected .error in an if', 'CHECKED',
    "if ((await supabase.from('sessions').delete().eq('id', id)).error) throw new Error('x');"],
  ['result handed to a policy function', 'CHECKED',
    "assertWriteSucceeded(await supabase.from('payments').update(patch).eq('id', id));"],
  ['write returned to the caller', 'RETURNED',
    "return supabase.from('payments').insert(row);"],
  ['builder resolved at a later checked await', 'BUILDER',
    "const pending = supabase.from('payments').update(patch).eq('id', id);\n  const { error } = await pending;\n  if (error) throw error;"],
  ['concise arrow port projects .error', 'PORT',
    "const write = async (r) => (await supabase.from('payments').insert(r)).error;\n  return write;"],
  // ── not a Supabase write at all.
  ['Map/Set methods of the same name', null,
    "cache.delete(key);\n  seen.insert?.(key);\n  list.update?.(0);"],
  ['write spelled only in strings and comments', null,
    "const doc = \"await supabase.from('p').insert(row)\";\n  /* await supabase.rpc('x') */\n  return doc;"],
];

export function runSelftest() {
  const dir = mkdtempSync(join(tmpdir(), 'bp-edge-unchecked-writes-'));
  const failures = [];
  try {
    SELFTEST_CASES.forEach(([name, expected, body], index) => {
      const path = join(dir, `case-${index + 1}.ts`);
      writeFileSync(
        path,
        `export async function handler(supabase: any, row: any, rows: any[], id: string, ` +
          `userId: string, patch: any, args: any, cache: any, seen: any, list: any, key: string) {\n` +
          `  ${body}\n}\n`,
      );
      const rows = scanFile(`supabase/functions/selftest-fixture/case-${index + 1}.ts`, readFileSync(path, 'utf8'));
      const verdicts = rows.map((row) => row.verdict);
      const ok =
        expected === null
          ? verdicts.length === 0
          : expected === 'UNCHECKED'
            ? verdicts.includes('UNCHECKED')
            : verdicts.length > 0 && verdicts.every((verdict) => verdict === expected);
      if (!ok) {
        failures.push(
          `case ${index + 1} (${name}): expected ${expected ?? 'no write rows'}, got [${verdicts.join(', ')}]`,
        );
      }
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return failures;
}

function main() {
  if (process.argv.includes('--selftest')) {
    const failures = runSelftest();
    if (failures.length > 0) {
      console.error('FAIL: INV-CONC-003 edge unchecked-write detector selftest misclassified:');
      for (const failure of failures) console.error(`  ${failure}`);
      process.exit(1);
    }
    console.log(`PASS: INV-CONC-003 edge unchecked-write detector selftest (${SELFTEST_CASES.length} cases)`);
    process.exitCode = runGuardRemovalSelftest(
      new URL('./scan-edge-unchecked-writes.test.mjs', import.meta.url),
      'G6.2 unchecked-write enforcement removal fails the verdict assertion and restores'
    );
    return;
  }
  const files = listEdgeSources();

  const rows = scanEdgeSources(files);

  // Non-vacuity (INV-VERIFY-011): a scan that matched nothing is not a pass.
  if (files.length < 180 || rows.length < 100) {
    console.error(
      `INV-CONC-003 scan is vacuous: ${files.length} files, ${rows.length} write sites. ` +
        'Expected >=180 files and >=100 sites. The glob or the pattern has stopped matching.'
    );
    process.exit(2);
  }

  const unchecked = rows.filter((r) => r.verdict === 'UNCHECKED');
  const tally = (v) => rows.filter((r) => r.verdict === v).length;
  console.log(
    `INV-CONC-003: ${files.length} files, ${rows.length} write sites — ` +
      `checked=${tally('CHECKED')} port=${tally('PORT')} builder=${tally('BUILDER')} ` +
      `returned=${tally('RETURNED')} UNCHECKED=${unchecked.length}`
  );
  for (const r of unchecked) console.log(`  ${r.file}:${r.line}  .${r.verb}()  — ${r.why}`);

  if (update) {
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE,
      current: unchecked.length,
      parseBaseline: parseScalarBaseline,
      compare: compareScalarDebt,
      serialize: (current, _baseline, original) => {
        const comments = original.split('\n').filter((line) => line.trim().startsWith('#'));
        return [`${current}`, ...comments].join('\n') + '\n';
      },
      label: 'unchecked Edge write baseline',
    });
    console.log(
      `baseline ${transition.changed ? 'tightened' : 'unchanged'} at ${unchecked.length}`
    );
    process.exit(0);
  }

  let baseline;
  try {
    baseline = parseScalarBaseline(readFileSync(BASELINE, 'utf8'));
  } catch (error) {
    console.error(`missing or unreadable baseline at ${BASELINE}: ${error.message}`);
    process.exit(2);
  }
  if (unchecked.length > baseline) {
    console.error(`FAIL: unchecked edge writes ${unchecked.length} > baseline ${baseline}`);
    process.exit(1);
  }
  if (unchecked.length < baseline) {
    console.error(
      `unchecked edge writes dropped ${baseline} -> ${unchecked.length}. ` +
        'Tighten it: node scripts/scan-edge-unchecked-writes.mjs --update'
    );
    process.exit(1);
  }
  console.log(`OK: ${unchecked.length} unchecked (baseline ${baseline})`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
