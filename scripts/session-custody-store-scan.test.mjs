import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  APPROVED_NATIVE_ADAPTER,
  KNOWN_AUTHORITY_NON_CONFORMANCES,
  KNOWN_NON_CONFORMANCES,
  NATIVE_AUTHORITY_FILE,
  scanAuthority,
  SCAN_ROOTS,
  evaluateRepositoryStores,
  isTestPath,
  main,
  scanSource,
} from './session-custody-store-scan.mjs';
import { REPO_ROOT } from './session-custody-ts-helper.mjs';

const ADAPTER_SOURCE = `class SecureSupabaseLocalStorage extends LocalStorage {
  @override
  Future<void> persistSession(String persistSessionString) =>
      _storage.write(key: persistSessionKey, value: persistSessionString);
}
`;

function repo(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'custody-store-scan-'));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), body);
  }
  // INV-VERIFY-010: the scanner fails closed on a missing scan root instead of
  // reporting "no findings" over a tree it never read, so every fixture root
  // must carry the roots it is supposed to have scanned.
  for (const { dir } of SCAN_ROOTS) mkdirSync(path.join(root, dir), { recursive: true });
  return root;
}

async function withRepo(files, fn) {
  const root = repo(files);
  try {
    return await fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const silent = () => {
  const lines = [];
  return { lines, io: { log: (l) => lines.push(l), error: (l) => lines.push(l) } };
};

test('FR-002 planted violation: a refresh token written to SharedPreferences fails the scan', async () => {
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      'apps/flutter/lib/core/auth/planted_cache.dart':
        "Future<void> cache(Session session) async {\n  await prefs.setString('refresh_token', session.refreshToken);\n}\n",
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.deepEqual(
        r.violations.map((v) => [v.location, v.kind, v.reason, v.lines]),
        [['apps/flutter/lib/core/auth/planted_cache.dart', 'shared_preferences', 'forbidden_store', [2]]],
      );
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 1);
      assert.ok(lines.some((l) => l.includes('CREDENTIAL_STORE_VIOLATION') && l.includes('planted_cache.dart:2')));
      // Never echoes the statement text, so no value can leak through the report.
      assert.ok(lines.every((l) => !l.includes('session.refreshToken')));
    },
  );
});

test('FR-002 the single approved native adapter is the only holder and passes', async () => {
  await withRepo({ [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE }, async (root) => {
    const r = await evaluateRepositoryStores(root, { known: [] });
    assert.equal(r.ok, true);
    assert.equal(r.authorityCount.native, 1);
    assert.deepEqual(r.violations, []);
  });
});

test('FR-002 a second platform secure-storage writer of tokens is a second authority', async () => {
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      'apps/flutter/lib/core/auth/token_copy.dart':
        "Future<void> copy(Session s) async {\n  await storage.write(key: 'access_token', value: s.accessToken);\n}\n",
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root, { known: [] });
      assert.equal(r.ok, false);
      assert.deepEqual(r.violations.map((v) => [v.location, v.reason]), [
        ['apps/flutter/lib/core/auth/token_copy.dart', 'second_authority'],
      ]);
    },
  );
});

test('FR-002 every forbidden store kind is detected', () => {
  const cases = [
    ['apps/flutter/lib/a.dart', "await db.into(db.sessions).insert(SessionsCompanion(refreshToken: Value(s.refreshToken)));", 'sqlite'],
    ['apps/flutter/lib/b.dart', "debugPrint('session ${session.accessToken}');", 'log'],
    ['apps/flutter/lib/c.dart', 'FirebaseCrashlytics.instance.setCustomKey("t", session.refreshToken);', 'crash_report'],
    ['apps/flutter/lib/d.dart', "analytics.logEvent(name: 'login', parameters: {'t': accessToken});", 'analytics'],
    ['apps/flutter/lib/e.dart', "final uri = Uri.parse('$base/cb?access_token=$accessToken');", 'url'],
    ['apps/flutter/lib/f.dart', "await enqueueMutation(body: {'refresh_token': refreshToken});", 'queued_mutation_body'],
    ['apps/portal/src/g.ts', "localStorage.setItem('sb-proj-auth-token', raw);", 'browser_storage'],
    ['apps/portal/src/h.ts', "sessionStorage.setItem('impersonation_token', data.token);", 'browser_storage'],
    ['apps/portal/src/i.ts', "console.log('refreshing', session.access_token);", 'log'],
    ['apps/portal/src/j.ts', "url.searchParams.set('access_token', token);", 'url'],
    ['apps/portal/src/k.ts', "import { openDB } from 'idb';\nawait store.put(refreshToken, 'refresh_token');", 'browser_storage'],
  ];
  for (const [rel, body, kind] of cases) {
    const surface = rel.endsWith('.dart') ? 'native' : 'portal';
    const kinds = scanSource(rel, surface, body).map((f) => f.kind);
    assert.ok(kinds.includes(kind), `${rel} expected ${kind}, got ${kinds.join(',')}`);
  }
});

test('FR-002 mentioning a token in a log string, or storing a non-credential, is not a finding', () => {
  assert.deepEqual(scanSource('apps/portal/src/a.ts', 'portal', "console.error('[Auth] refresh token failed', error);"), []);
  assert.deepEqual(scanSource('apps/flutter/lib/a.dart', 'native', "debugPrint('access token expired');"), []);
  assert.deepEqual(scanSource('apps/portal/src/b.ts', 'portal', "sessionStorage.setItem('correlationId', id);"), []);
  assert.deepEqual(scanSource('apps/portal/src/c.ts', 'portal', '// localStorage.setItem("refresh_token", t);'), []);
});

test('FR-002 the existing SharedPreferencesUpdateCheckerCache stores no credential and is not a false positive', () => {
  const rel = 'apps/flutter/lib/core/update/update_checker_cache.dart';
  const body = readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  assert.match(body, /class SharedPreferencesUpdateCheckerCache/);
  assert.deepEqual(scanSource(rel, 'native', body), []);
});

test('FR-002 test files are not scanned', () => {
  assert.equal(isTestPath('apps/flutter/lib/core/auth/x_test.dart'), true);
  assert.equal(isTestPath('apps/portal/src/tests/auth/x.ts'), true);
  assert.equal(isTestPath('apps/portal/src/lib/auth/x.test.ts'), true);
  assert.equal(isTestPath('apps/portal/src/lib/auth/x.ts'), false);
});

test('FR-002 a persisted session fixed by the BFF cutover is a new violation if it returns', async () => {
  const rel = 'apps/portal/src/lib/auth/supabase-client.ts';
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      [rel]: 'export const supabase = createClient(url, key, {\n  auth: { storage: s, persistSession: true },\n});\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.deepEqual(r.knownViolations, []);
      assert.equal(r.violations[0].location, rel);
    },
  );
});

test('FR-002 the portal-persisted Supabase browser session is a named known violation with a reason, not a pass', async () => {
  const rel = 'apps/portal/src/integrations/supabase/client.ts';
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      [rel]: 'export const supabase = createClient(url, key, {\n  auth: { storage: s, persistSession: true },\n});\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, true);
      assert.deepEqual(r.violations, []);
      assert.equal(r.knownViolations.length, 1);
      const [k] = r.knownViolations;
      assert.equal(k.location, rel);
      assert.equal(k.reason, 'forbidden_store');
      assert.equal(k.known, true);
      assert.match(k.reason_text, /CLAUDE\.md rule 3.*ADR-005/);
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 0);
      assert.ok(lines.some((l) => l.startsWith('::warning::KNOWN_CREDENTIAL_STORE_NON_CONFORMANCE') && l.includes(rel)));
      assert.ok(lines.some((l) => l.includes('not a pass')));
    },
  );
});

test('FR-002 the allowlist is exact: the same session persistence in a new file fails', async () => {
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      'apps/portal/src/lib/auth/another-client.ts': 'createClient(u, k, { auth: { persistSession: true } });\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.equal(r.violations[0].location, 'apps/portal/src/lib/auth/another-client.ts');
    },
  );
  // An allowlisted file that ALSO writes a token to web storage is not excused.
  const rel = KNOWN_NON_CONFORMANCES[0].location;
  await withRepo(
    {
      [rel]: "createClient(u, k, { auth: { persistSession: true } });\nlocalStorage.setItem('refresh_token', t);\n",
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.equal(r.violations[0].location, rel);
    },
  );
});

test('FR-002 the real repository: the update-checker cache is clean and only the generated client is a known non-conformance', async () => {
  const r = await evaluateRepositoryStores(REPO_ROOT);
  assert.equal(r.ok, true);
  assert.ok(r.findings.every((f) => !f.location.endsWith('update_checker_cache.dart')));
  // The BFF cutover (ADR-005) removed the persisted browser session from
  // lib/auth/supabase-client.ts and lib/tenancy/dbFactory.ts. The known set is
  // exact, so a non-conformance that is fixed must also leave this list.
  const known = [...new Set(r.knownViolations.map((k) => k.location))];
  assert.deepEqual(known, ['apps/portal/src/integrations/supabase/client.ts']);
  assert.ok(r.knownViolations.every((k) => k.reason_text.length > 0));
});

// ---------------------------------------------------------------------------
// F1 (ADR-012 4.1-4.2, INV-SEC-077 FR-002): one authority, one writer.
// ---------------------------------------------------------------------------

const AUTHORITY_SOURCE = `class NativeSessionAuthority {
  NativeSessionAuthority._(this._storage);
  factory NativeSessionAuthority(FlutterSecureStorage s) => NativeSessionAuthority._(s);
  static NativeSessionAuthority forStorage(FlutterSecureStorage s) => NativeSessionAuthority._(s);
  SecureSupabaseLocalStorage localStorage() => SecureSupabaseLocalStorage(persistSessionKey: k, gate: g);
  @override
  String toString() => 'NativeSessionAuthority(\${d.name})';
}
`;

test('F1 INV-SEC-077 a NativeSessionAuthority construction outside its factories fails the scan', async () => {
  const rel = 'apps/flutter/lib/core/api/planted_interceptor.dart';
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      [NATIVE_AUTHORITY_FILE]: AUTHORITY_SOURCE,
      [rel]: 'final a = sessionRefresh == null\n    ? NativeSessionAuthority.forStorage(s)\n    : NativeSessionAuthority(s, refresher: r);\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.deepEqual(
        r.authorityViolations.map((v) => [v.rule, v.location]),
        [['authority_construction', rel]],
      );
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 1);
      assert.ok(lines.some((l) => l.startsWith('::error::SESSION_AUTHORITY_VIOLATION rule=authority_construction')));
    },
  );
});

test('F1 INV-SEC-077 an ungated adapter built outside the authority is a second writer and fails', () => {
  const findings = scanAuthority(
    'apps/flutter/lib/core/bootstrap/planted.dart',
    'final store = SecureSupabaseLocalStorage(persistSessionKey: key);\n',
  );
  assert.deepEqual(findings.map((f) => f.rule), ['adapter_construction']);
});

test('F1 INV-SEC-077 the public writer class built elsewhere is a second write path and fails', () => {
  const findings = scanAuthority(
    'apps/flutter/lib/core/offline/planted_writer.dart',
    'await NativeSessionEntryWriter(storage, key).writeVerified(v);\n',
  );
  assert.deepEqual(findings.map((f) => f.rule), ['writer_construction']);
});

test('F1 INV-SEC-077 mutation: a second writer of the persist key fails the scan; the one writer passes', async () => {
  const second = 'apps/flutter/lib/core/api/planted_refresh.dart';
  for (const body of [
    'await storage.write(key: persistSessionKey, value: representation);\n',
    'await storage.write(\n  key: persistSessionKey,\n  value: v,\n);\n',
    'await storage.delete(key: persistSessionKey);\n',
    'await storage.write(key: nativeSessionPersistKey(), value: v);\n',
    "await storage.write(key: 'sb-abc-auth-token', value: v);\n",
  ]) {
    await withRepo(
      { [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE, [NATIVE_AUTHORITY_FILE]: AUTHORITY_SOURCE, [second]: body },
      async (root) => {
        const r = await evaluateRepositoryStores(root);
        assert.equal(r.ok, false, body);
        assert.deepEqual(r.authorityViolations.map((v) => [v.rule, v.location]), [['persist_key_writer', second]], body);
      },
    );
  }
  // The same write inside the approved adapter (the one writer) is not a finding.
  assert.deepEqual(scanAuthority(APPROVED_NATIVE_ADAPTER, 'await _storage.write(key: persistSessionKey, value: v);\n'), []);
});

test('F1 INV-SEC-077 the factories, a string mention and an unrelated key are not findings', () => {
  assert.deepEqual(scanAuthority(NATIVE_AUTHORITY_FILE, AUTHORITY_SOURCE), []);
  const other = 'apps/flutter/lib/core/auth/other.dart';
  assert.deepEqual(scanAuthority(other, "debugPrint('NativeSessionAuthority(disabled)');\n"), []);
  assert.deepEqual(scanAuthority(other, 'final a = NativeSessionAuthority.forStorage(s);\n'), []);
  assert.deepEqual(scanAuthority(other, 'await storage.delete(key: key);\n'), []);
  assert.deepEqual(scanAuthority(other, 'await storage.write(key: syncUserIdKey, value: id);\n'), []);
});

test('F1 INV-SEC-077 the real repository has one approved writer and no known authority non-conformances', async () => {
  const r = await evaluateRepositoryStores(REPO_ROOT);
  assert.equal(r.ok, true);
  assert.deepEqual(r.authorityViolations, []);
  assert.equal(r.authorityCount.native, 1);
  assert.deepEqual(r.knownAuthorityViolations, []);
});

test('F1 INV-SEC-077 a second credential store still fails the scan', async () => {
  const second = 'apps/flutter/lib/core/api/planted_second_store.dart';
  await withRepo(
    { [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE, [NATIVE_AUTHORITY_FILE]: AUTHORITY_SOURCE, [second]: "await prefs.setString('refresh_token', t);\n" },
    async (root) => {
      const r = await evaluateRepositoryStores(root, { known: [], knownAuthority: [] });
      assert.equal(r.ok, false);
      assert.ok(
        r.violations.some((v) => v.location === second && v.kind === 'shared_preferences'),
        'expected a forbidden second credential store',
      );
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 1);
      assert.ok(lines.some((l) => l.startsWith('::error::CREDENTIAL_STORE_VIOLATION') && l.includes(second)));
    },
  );
});
