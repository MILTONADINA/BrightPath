#!/usr/bin/env node
/**
 * session-custody-store-scan.mjs - FR-002 "no second credential store"
 * repository scan (feature 34, BP-BLUEPRINT-0153-001). Pure Node: no network,
 * no secrets, no env, never prints a value.
 *
 * Walks the non-test sources of apps/flutter/lib (*.dart) and apps/portal/src
 * (*.ts, *.tsx) and finds every statement that writes provider credential
 * material (an access/refresh/id/session/auth/impersonation token or the
 * persisted provider session) into a store. Each finding becomes a
 * CredentialStoreDeclaration that is judged by evaluateCredentialAuthority in
 * backend/src/common/session-custody/credential-authority.helper.ts (loaded,
 * not copied). Forbidden kinds are FORBIDDEN_CREDENTIAL_STORE_KINDS:
 * SharedPreferences, SQLite/Drift, logs, crash reports, analytics, URL query
 * strings, queued mutation bodies and browser storage (localStorage,
 * sessionStorage, IndexedDB).
 *
 * The single approved native holder is the platform secure adapter
 * SecureSupabaseLocalStorage (APPROVED_NATIVE_ADAPTER); any other file writing
 * credential material to platform secure storage is a second authority.
 *
 * F1 (ADR-012 4.1-4.2, INV-SEC-077 "one custodian"): the native session
 * authority is constructed only by its own factories and is the only writer
 * of the session entry. AUTHORITY_RULES flag, outside the authority file, any
 * `NativeSessionAuthority(` or `SecureSupabaseLocalStorage(` construction, and,
 * outside the approved adapter (home of the one NativeSessionEntryWriter), any
 * write or delete of the persist key. KNOWN_AUTHORITY_NON_CONFORMANCES names
 * the remaining exact (location, rule) pairs; they are reported, never passed.
 *
 * KNOWN_NON_CONFORMANCES lists the portal-persisted Supabase browser session,
 * a documented transitional non-conformance and release blocker (CLAUDE.md
 * rule 3, ADR-005). It is REPORTED as a named known violation with its reason,
 * never as a pass; any other violation exits 1.
 *
 * Usage: node scripts/session-custody-store-scan.mjs [--root DIR] [--json]
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadCredentialAuthorityHelper } from './session-custody-ts-helper.mjs';

export const SCAN_ROOTS = [
  { dir: 'apps/flutter/lib', surface: 'native', exts: ['.dart'] },
  { dir: 'apps/portal/src', surface: 'portal', exts: ['.ts', '.tsx'] },
];

export const APPROVED_NATIVE_ADAPTER = 'apps/flutter/lib/core/auth/secure_supabase_local_storage.dart';

export const NATIVE_AUTHORITY_FILE = 'apps/flutter/lib/core/auth/native_session_authority.dart';

/** F1 rules, judged on string-stripped statements of native (Dart) sources. */
export const AUTHORITY_RULES = [
  { rule: 'authority_construction', re: /\bNativeSessionAuthority\s*\(/, allowed: [NATIVE_AUTHORITY_FILE] },
  // The one writer: declared (and used) in the adapter file, built only by the
  // authority and the refresher. Anywhere else it is a second write path.
  {
    rule: 'writer_construction',
    re: /\bNativeSessionEntryWriter\s*\(/,
    allowed: [APPROVED_NATIVE_ADAPTER, NATIVE_AUTHORITY_FILE, 'apps/flutter/lib/core/api/native_session_refresh.dart'],
  },
  // The adapter file only declares the constructor; the authority builds it.
  { rule: 'adapter_construction', re: /\bSecureSupabaseLocalStorage\s*\(/, allowed: [NATIVE_AUTHORITY_FILE, APPROVED_NATIVE_ADAPTER] },
  {
    rule: 'persist_key_writer',
    re: /\.(?:write|delete)\s*\(\s*key\s*:\s*(?:this\s*\.\s*)?(?:persistSessionKey\b|_?persistKey\b|nativeSessionPersistKey\s*\(|""\s*$)/,
    allowed: [APPROVED_NATIVE_ADAPTER],
    literal: /\.(?:write|delete)\s*\(\s*key\s*:\s*['"]sb-[^'"]*-auth-token['"]/,
  },
];

/** Exact (location, rule) pairs reported as known, never as a pass. */
export const KNOWN_AUTHORITY_NON_CONFORMANCES = [
  {
    location: 'apps/flutter/lib/core/auth/refresh_only_session.dart',
    rule: 'persist_key_writer',
    reason:
      'migrateToSingleCustody rewrites the entry to the refresh-only form outside the one compare-and-swap writer (ADR-012 4.2); the file belongs to another custody slice and must route through NativeSessionEntryWriter.',
  },
];

const ADR005_REASON =
  'Transitional portal-persisted Supabase browser session (CLAUDE.md rule 3, ADR-005): documented non-conformance and release blocker until the BFF session replaces it.';

/** Exact (location, kind, rule) triples reported as known, never as a pass. */
export const KNOWN_NON_CONFORMANCES = [
  { location: 'apps/portal/src/integrations/supabase/client.ts', kind: 'browser_storage', rule: 'supabase_browser_session', reason: ADR005_REASON },
];

/** Provider credential material: tokens and the persisted provider session. */
const CREDENTIAL =
  /\b(?:access|refresh|id|session|auth|impersonation|provider)[_-]?token\b|\bpersistSession(?:String)?\b|\bsb-[A-Za-z0-9${}_-]*-auth-token\b/i;

const URL_RULE = {
  kind: 'url',
  rule: 'url_query',
  re: /[?&](?:access_token|refresh_token|id_token|token)=|searchParams\s*\.\s*(?:set|append)\s*\(|queryParameters\s*:|URLSearchParams\s*\(/,
  identifiersOnly: false,
};

/**
 * Sink rules per language. identifiersOnly: credential must appear outside a
 * string literal (a log line that merely mentions "refresh token" is fine; a
 * log line that interpolates accessToken is not).
 */
const RULES = {
  dart: [
    { kind: 'shared_preferences', rule: 'shared_preferences_set', re: /\.(?:setString|setStringList)\s*\(/, identifiersOnly: false },
    { kind: 'sqlite', rule: 'sqlite_or_drift_write', re: /\b(?:rawInsert|rawUpdate|customStatement|customInsert|insertOnConflictUpdate|insertReturning)\s*\(|\.insert\s*\(|Companion\s*\(/, identifiersOnly: false },
    { kind: 'log', rule: 'log_call', re: /\b(?:print|debugPrint|log)\s*\(|\b(?:developer|logger|_logger|_log|log)\s*\.\s*\w+\s*\(/, identifiersOnly: true },
    { kind: 'crash_report', rule: 'crash_report_call', re: /\b(?:Sentry|FirebaseCrashlytics)\b|\b(?:captureException|captureMessage|recordError|setCustomKey|addBreadcrumb)\s*\(/, identifiersOnly: true },
    { kind: 'analytics', rule: 'analytics_call', re: /\b(?:analytics|_analytics|FirebaseAnalytics|posthog|Posthog)\b[\w.]*\s*\.\s*\w+\s*\(|\blogEvent\s*\(/, identifiersOnly: true },
    { kind: 'queued_mutation_body', rule: 'queued_mutation', re: /\b(?:enqueue\w*|outbox\w*|addPendingOp\w*|queueMutation\w*)\s*\(|\bPendingOp\w*\s*\(/, identifiersOnly: true },
    URL_RULE,
    { kind: 'platform_secure_adapter', rule: 'secure_storage_write', re: /\.write\s*\(\s*key\s*:/, identifiersOnly: false },
  ],
  ts: [
    { kind: 'browser_storage', rule: 'supabase_browser_session', re: /\bpersistSession\s*:\s*true\b/, identifiersOnly: false, selfEvident: true },
    { kind: 'browser_storage', rule: 'web_storage_set', re: /\b(?:localStorage|sessionStorage)\s*\.\s*setItem\s*\(/, identifiersOnly: false },
    { kind: 'browser_storage', rule: 'indexeddb_write', re: /\.(?:put|add|set)\s*\(/, identifiersOnly: false, fileGuard: /\bindexedDB\b|\bopenDB\b|from\s+['"]idb(?:-keyval)?['"]/ },
    { kind: 'log', rule: 'log_call', re: /\b(?:console|prodConsole|logger|log)\s*\.\s*(?:log|info|warn|error|debug|trace)\s*\(/, identifiersOnly: true },
    { kind: 'crash_report', rule: 'crash_report_call', re: /\bSentry\s*\.\s*\w+\s*\(|\bcapture(?:Exception|Message)\s*\(|\bsetExtra\s*\(/, identifiersOnly: true },
    { kind: 'analytics', rule: 'analytics_call', re: /\b(?:analytics|AnalyticsService|posthog|gtag|mixpanel)\b[\w.]*\s*\.\s*\w+\s*\(|\btrack(?:Event)?\s*\(/, identifiersOnly: true },
    { kind: 'queued_mutation_body', rule: 'queued_mutation', re: /\b(?:enqueue\w*|outbox\w*|queueMutation\w*|addToQueue)\s*\(|\bofflineQueue\s*\.\s*\w+\s*\(/, identifiersOnly: true },
    URL_RULE,
  ],
};

const TEST_SEGMENTS = new Set(['test', 'tests', '__tests__', '__mocks__', 'integration_test', 'testing']);

export function isTestPath(rel) {
  const parts = rel.split('/');
  if (parts.some((p) => TEST_SEGMENTS.has(p))) return true;
  const name = parts[parts.length - 1];
  return /_test\.dart$|\.(?:test|spec|stories)\.tsx?$/.test(name);
}

function walk(root, dir, exts, out) {
  const abs = path.join(root, dir);
  // INV-VERIFY-010: a missing scan root used to contribute zero files, so the
  // gate reported "no second credential store" over a surface it never read.
  if (!existsSync(abs)) {
    throw new Error(`INV-VERIFY-010: required scan root is missing: ${dir}`);
  }
  for (const name of readdirSync(abs).sort()) {
    const rel = path.posix.join(dir, name);
    const st = lstatSync(path.join(root, rel));
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      walk(root, rel, exts, out);
    } else if (st.isFile() && exts.some((e) => name.endsWith(e)) && !name.endsWith('.d.ts')) {
      if (!isTestPath(rel)) out.push(rel);
    }
  }
}

/** Removes string-literal text but keeps interpolations (${x}, $x). */
export function stripStrings(text) {
  return text.replace(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g, (_m, _q, body) => {
    const kept = [...body.matchAll(/\$\{([^}]*)\}|\$([A-Za-z_]\w*)/g)].map((m) => m[1] ?? m[2]);
    return ` "" ${kept.join(' ')} `;
  });
}

function dropComment(line) {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return '';
  let quotes = 0;
  for (let i = 0; i < line.length - 1; i += 1) {
    const c = line[i];
    if ((c === "'" || c === '"' || c === '`') && line[i - 1] !== '\\') quotes += 1;
    if (c === '/' && line[i + 1] === '/' && quotes % 2 === 0 && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/** Joins a call that spans lines (unbalanced parentheses) into one statement. */
export function statements(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    let stmt = dropComment(lines[i]);
    if (!stmt.trim()) continue;
    let depth = 0;
    const balance = (s) => {
      const bare = stripStrings(s);
      depth += (bare.match(/\(/g) ?? []).length - (bare.match(/\)/g) ?? []).length;
    };
    balance(stmt);
    let j = i;
    while (depth > 0 && j + 1 < lines.length && j - i < 8) {
      j += 1;
      const next = dropComment(lines[j]);
      stmt += ` ${next.trim()}`;
      balance(next);
    }
    out.push({ line: i + 1, text: stmt });
  }
  return out;
}

/** All credential-store findings of one file. Never carries a value. */
export function scanSource(rel, surface, text) {
  // A file-level prerequisite is invariant across its statements. Re-testing
  // the full generated type maps for every statement makes this scan quadratic.
  const rules = (rel.endsWith('.dart') ? RULES.dart : RULES.ts).filter(
    (r) => !r.fileGuard || r.fileGuard.test(text)
  );
  const findings = [];
  const seen = new Set();
  for (const { line, text: stmt } of statements(text)) {
    for (const r of rules) {
      if (!r.re.test(stmt)) continue;
      const subject = r.identifiersOnly ? stripStrings(stmt) : stmt;
      if (!r.selfEvident && !CREDENTIAL.test(subject)) continue;
      const key = `${line}:${r.kind}:${r.rule}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({ surface, kind: r.kind, rule: r.rule, location: rel, line });
    }
  }
  return findings;
}

/** F1 findings of one native file. Never carries a value. */
export function scanAuthority(rel, text) {
  if (!rel.endsWith('.dart')) return [];
  const findings = [];
  for (const { line, text: stmt } of statements(text)) {
    const bare = stripStrings(stmt);
    for (const r of AUTHORITY_RULES) {
      if (r.allowed.includes(rel)) continue;
      if (r.re.test(bare) || (r.literal && r.literal.test(stmt))) {
        findings.push({ rule: r.rule, location: rel, line });
      }
    }
  }
  return findings;
}

export function scanRepositoryAuthority(root) {
  const files = [];
  walk(root, SCAN_ROOTS[0].dir, SCAN_ROOTS[0].exts, files);
  return files.flatMap((rel) => scanAuthority(rel, readFileSync(path.join(root, rel), 'utf8')));
}

export function scanRepository(root) {
  const findings = [];
  for (const { dir, surface, exts } of SCAN_ROOTS) {
    const files = [];
    walk(root, dir, exts, files);
    for (const rel of files) {
      findings.push(...scanSource(rel, surface, readFileSync(path.join(root, rel), 'utf8')));
    }
  }
  return findings;
}

/** One declaration per (surface, kind, file); the approved adapter is listed first. */
export function toDeclarations(findings) {
  const by = new Map();
  for (const f of findings) {
    const key = `${f.surface}|${f.kind}|${f.location}`;
    if (!by.has(key)) by.set(key, { surface: f.surface, kind: f.kind, location: f.location, holdsProviderCredential: true });
  }
  return [...by.values()].sort((a, b) => {
    const rank = (d) => (d.location === APPROVED_NATIVE_ADAPTER ? 0 : 1);
    return rank(a) - rank(b) || a.location.localeCompare(b.location) || a.kind.localeCompare(b.kind);
  });
}

function knownFor(violation, findings, known) {
  const rules = new Set(
    findings.filter((f) => f.location === violation.location && f.kind === violation.kind).map((f) => f.rule),
  );
  const entries = known.filter((k) => k.location === violation.location && k.kind === violation.kind);
  // Known only when EVERY finding behind the violation is an allowlisted rule.
  if (entries.length === 0 || ![...rules].every((r) => entries.some((k) => k.rule === r))) return null;
  return entries[0];
}

export async function evaluateRepositoryStores(
  root,
  { known = KNOWN_NON_CONFORMANCES, knownAuthority = KNOWN_AUTHORITY_NON_CONFORMANCES } = {},
) {
  const helper = await loadCredentialAuthorityHelper();
  const findings = scanRepository(root);
  const verdict = helper.evaluateCredentialAuthority(toDeclarations(findings));
  const violations = [];
  const knownViolations = [];
  for (const v of verdict.violations) {
    const lines = findings.filter((f) => f.location === v.location && f.kind === v.kind).map((f) => f.line);
    const entry = { ...v, lines };
    const k = knownFor(v, findings, known);
    if (k) knownViolations.push({ ...entry, known: true, reason_text: k.reason });
    else violations.push(entry);
  }
  const authorityViolations = [];
  const knownAuthorityViolations = [];
  for (const f of scanRepositoryAuthority(root)) {
    const k = knownAuthority.find((e) => e.location === f.location && e.rule === f.rule);
    if (k) knownAuthorityViolations.push({ ...f, known: true, reason_text: k.reason });
    else authorityViolations.push(f);
  }
  return {
    ok: violations.length === 0 && authorityViolations.length === 0,
    authorityViolations,
    knownAuthorityViolations,
    authorityCount: verdict.authorityCount,
    forbiddenKinds: [...helper.FORBIDDEN_CREDENTIAL_STORE_KINDS],
    findings,
    violations,
    knownViolations,
  };
}

function parseArgs(argv) {
  const out = { root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), json: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && argv[i + 1]) out.root = path.resolve(argv[++i]);
    else if (argv[i] === '--json') out.json = true;
    else throw new Error(`CUSTODY_USAGE unknown argument ${argv[i]}`);
  }
  return out;
}

export async function main(argv, io = console) {
  let args;
  let result;
  try {
    args = parseArgs(argv);
    result = await evaluateRepositoryStores(args.root);
  } catch (error) {
    io.error(`::error::${error.message}`);
    return 1;
  }
  if (args.json) {
    io.log(JSON.stringify({ ok: result.ok, authorityCount: result.authorityCount, violations: result.violations, knownViolations: result.knownViolations, authorityViolations: result.authorityViolations, knownAuthorityViolations: result.knownAuthorityViolations }, null, 2));
  }
  for (const k of result.knownAuthorityViolations) {
    io.error(`::warning::KNOWN_SESSION_AUTHORITY_NON_CONFORMANCE rule=${k.rule} location=${k.location}:${k.line} known_reason="${k.reason_text}"`);
  }
  for (const v of result.authorityViolations) {
    io.error(`::error::SESSION_AUTHORITY_VIOLATION rule=${v.rule} location=${v.location}:${v.line}`);
  }
  for (const k of result.knownViolations) {
    io.error(
      `::warning::KNOWN_CREDENTIAL_STORE_NON_CONFORMANCE surface=${k.surface} kind=${k.kind} location=${k.location}:${k.lines.join(',')} reason=${k.reason} known_reason="${k.reason_text}"`,
    );
  }
  for (const v of result.violations) {
    io.error(
      `::error::CREDENTIAL_STORE_VIOLATION surface=${v.surface} kind=${v.kind} location=${v.location}:${v.lines.join(',')} reason=${v.reason}`,
    );
  }
  if (!result.ok) return 1;
  if (!args.json) {
    io.log(
      `Credential stores verified: native authorities=${result.authorityCount.native}, known non-conformances=${result.knownViolations.length + result.knownAuthorityViolations.length} (not a pass; release blockers).`,
    );
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
