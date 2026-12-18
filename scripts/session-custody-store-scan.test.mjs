import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import {
  APPROVED_NATIVE_ADAPTER,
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
import { BROWSER_STORE_PROBES } from './p35-browser-store-probes.mjs';

// The backend's own pinned `typescript` (backend/node_modules), as session-custody-ts-helper.mjs
// loads it: the workflow-guards job installs only backend dependencies, so a bare
// `import 'typescript'` from scripts/ resolves to the absent root node_modules.
const ts = createRequire(path.join(REPO_ROOT, 'backend', 'package.json'))('typescript');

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
        [
          [
            'apps/flutter/lib/core/auth/planted_cache.dart',
            'shared_preferences',
            'forbidden_store',
            [2],
          ],
        ]
      );
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 1);
      assert.ok(
        lines.some(
          (l) => l.includes('CREDENTIAL_STORE_VIOLATION') && l.includes('planted_cache.dart:2')
        )
      );
      // Never echoes the statement text, so no value can leak through the report.
      assert.ok(lines.every((l) => !l.includes('session.refreshToken')));
    }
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
      assert.deepEqual(
        r.violations.map((v) => [v.location, v.reason]),
        [['apps/flutter/lib/core/auth/token_copy.dart', 'second_authority']]
      );
    }
  );
});

test('FR-002 every forbidden store kind is detected', () => {
  const cases = [
    [
      'apps/flutter/lib/a.dart',
      'await db.into(db.sessions).insert(SessionsCompanion(refreshToken: Value(s.refreshToken)));',
      'sqlite',
    ],
    ['apps/flutter/lib/b.dart', "debugPrint('session ${session.accessToken}');", 'log'],
    [
      'apps/flutter/lib/c.dart',
      'FirebaseCrashlytics.instance.setCustomKey("t", session.refreshToken);',
      'crash_report',
    ],
    [
      'apps/flutter/lib/d.dart',
      "analytics.logEvent(name: 'login', parameters: {'t': accessToken});",
      'analytics',
    ],
    [
      'apps/flutter/lib/e.dart',
      "final uri = Uri.parse('$base/cb?access_token=$accessToken');",
      'url',
    ],
    [
      'apps/flutter/lib/f.dart',
      "await enqueueMutation(body: {'refresh_token': refreshToken});",
      'queued_mutation_body',
    ],
    ['apps/portal/src/g.ts', "localStorage.setItem('sb-proj-auth-token', raw);", 'browser_storage'],
    [
      'apps/portal/src/h.ts',
      "sessionStorage.setItem('impersonation_token', data.token);",
      'browser_storage',
    ],
    ['apps/portal/src/i.ts', "console.log('refreshing', session.access_token);", 'log'],
    ['apps/portal/src/j.ts', "url.searchParams.set('access_token', token);", 'url'],
    [
      'apps/portal/src/k.ts',
      "import { openDB } from 'idb';\nawait store.put(refreshToken, 'refresh_token');",
      'browser_storage',
    ],
  ];
  for (const [rel, body, kind] of cases) {
    const surface = rel.endsWith('.dart') ? 'native' : 'portal';
    const kinds = scanSource(rel, surface, body).map((f) => f.kind);
    assert.ok(kinds.includes(kind), `${rel} expected ${kind}, got ${kinds.join(',')}`);
  }
});

test('FR-002 mentioning a token in a log string, or storing a non-credential, is not a finding', () => {
  assert.deepEqual(
    scanSource(
      'apps/portal/src/a.ts',
      'portal',
      "console.error('[Auth] refresh token failed', error);"
    ),
    []
  );
  assert.deepEqual(
    scanSource('apps/flutter/lib/a.dart', 'native', "debugPrint('access token expired');"),
    []
  );
  assert.deepEqual(
    scanSource('apps/portal/src/b.ts', 'portal', "sessionStorage.setItem('correlationId', id);"),
    []
  );
  assert.deepEqual(
    scanSource('apps/portal/src/c.ts', 'portal', '// localStorage.setItem("refresh_token", t);'),
    []
  );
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
      [rel]:
        'export const supabase = createClient(url, key, {\n  auth: { storage: s, persistSession: true },\n});\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.deepEqual(r.knownViolations, []);
      assert.equal(r.violations[0].location, rel);
    }
  );
});

test('FR-002 the portal-persisted Supabase browser session is a named known violation with a reason, not a pass', async () => {
  const rel = 'apps/portal/src/integrations/supabase/client.ts';
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      [rel]:
        'export const supabase = createClient(url, key, {\n  auth: { storage: s, persistSession: true },\n});\n',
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
      assert.ok(
        lines.some(
          (l) =>
            l.startsWith('::warning::KNOWN_CREDENTIAL_STORE_NON_CONFORMANCE') && l.includes(rel)
        )
      );
      assert.ok(lines.some((l) => l.includes('not a pass')));
    }
  );
});

test('FR-002 the allowlist is exact: the same session persistence in a new file fails', async () => {
  await withRepo(
    {
      [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
      'apps/portal/src/lib/auth/another-client.ts':
        'createClient(u, k, { auth: { persistSession: true } });\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.equal(r.violations[0].location, 'apps/portal/src/lib/auth/another-client.ts');
    }
  );
  // An allowlisted file that ALSO writes a token to web storage is not excused.
  const rel = KNOWN_NON_CONFORMANCES[0].location;
  await withRepo(
    {
      [rel]:
        "createClient(u, k, { auth: { persistSession: true } });\nlocalStorage.setItem('refresh_token', t);\n",
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.equal(r.violations[0].location, rel);
    }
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
      [rel]:
        'final a = sessionRefresh == null\n    ? NativeSessionAuthority.forStorage(s)\n    : NativeSessionAuthority(s, refresher: r);\n',
    },
    async (root) => {
      const r = await evaluateRepositoryStores(root);
      assert.equal(r.ok, false);
      assert.deepEqual(
        r.authorityViolations.map((v) => [v.rule, v.location]),
        [['authority_construction', rel]]
      );
      const { io, lines } = silent();
      assert.equal(await main(['--root', root], io), 1);
      assert.ok(
        lines.some((l) =>
          l.startsWith('::error::SESSION_AUTHORITY_VIOLATION rule=authority_construction')
        )
      );
    }
  );
});

test('F1 INV-SEC-077 an ungated adapter built outside the authority is a second writer and fails', () => {
  const findings = scanAuthority(
    'apps/flutter/lib/core/bootstrap/planted.dart',
    'final store = SecureSupabaseLocalStorage(persistSessionKey: key);\n'
  );
  assert.deepEqual(
    findings.map((f) => f.rule),
    ['adapter_construction']
  );
});

test('F1 INV-SEC-077 the public writer class built elsewhere is a second write path and fails', () => {
  const findings = scanAuthority(
    'apps/flutter/lib/core/offline/planted_writer.dart',
    'await NativeSessionEntryWriter(storage, key).writeVerified(v);\n'
  );
  assert.deepEqual(
    findings.map((f) => f.rule),
    ['writer_construction']
  );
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
      {
        [APPROVED_NATIVE_ADAPTER]: ADAPTER_SOURCE,
        [NATIVE_AUTHORITY_FILE]: AUTHORITY_SOURCE,
        [second]: body,
      },
      async (root) => {
        const r = await evaluateRepositoryStores(root);
        assert.equal(r.ok, false, body);
        assert.deepEqual(
          r.authorityViolations.map((v) => [v.rule, v.location]),
          [['persist_key_writer', second]],
          body
        );
      }
    );
  }
  // The same write inside the approved adapter (the one writer) is not a finding.
  assert.deepEqual(
    scanAuthority(
      APPROVED_NATIVE_ADAPTER,
      'await _storage.write(key: persistSessionKey, value: v);\n'
    ),
    []
  );
});

test('F1 INV-SEC-077 the factories, a string mention and an unrelated key are not findings', () => {
  assert.deepEqual(scanAuthority(NATIVE_AUTHORITY_FILE, AUTHORITY_SOURCE), []);
  const other = 'apps/flutter/lib/core/auth/other.dart';
  assert.deepEqual(scanAuthority(other, "debugPrint('NativeSessionAuthority(disabled)');\n"), []);
  assert.deepEqual(scanAuthority(other, 'final a = NativeSessionAuthority.forStorage(s);\n'), []);
  assert.deepEqual(scanAuthority(other, 'await storage.delete(key: key);\n'), []);
  assert.deepEqual(
    scanAuthority(other, 'await storage.write(key: syncUserIdKey, value: id);\n'),
    []
  );
});

test('F1 INV-SEC-077 the real repository has one authority and no persist-key writer outside it, even with no allowance', async () => {
  // The FR-022 migration writer now routes through NativeSessionEntryWriter
  // (refresh_only_session.dart), so the known non-conformance is gone. Scan
  // with an EMPTY allowlist: a construction or a persist-key write anywhere
  // outside the approved adapter fails here, whatever the scanner's
  // KNOWN_AUTHORITY_NON_CONFORMANCES list says.
  const r = await evaluateRepositoryStores(REPO_ROOT, { knownAuthority: [] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.authorityViolations, []);
  assert.equal(r.authorityCount.native, 1);
  assert.deepEqual(r.knownAuthorityViolations, []);
});

// ADR-012 4.7 / INV-SEC-070: source-bound census of secure-adapter entries.
// Preferences and legacy metadata below remain reserved too; never trade an
// older key for a newly added one. These are synthetic identifiers, not secrets.
test('FR-002 the IndexedDB prerequisite applies to the whole file without narrowing sink coverage', () => {
  const sink = "await store.put(refreshToken, 'refresh_token');\n";
  assert.deepEqual(scanSource('apps/portal/src/store.ts', 'portal', sink), []);
  for (const source of [
    `${sink}import { openDB } from 'idb';\n`,
    `import { openDB } from 'idb';\n${sink}`,
  ]) {
    const findings = scanSource('apps/portal/src/store.ts', 'portal', source);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].kind, 'browser_storage');
    assert.equal(findings[0].rule, 'indexeddb_write');
  }
});

const NATIVE_KEY_CENSUS = [
  ['bp_local_store_key_v1', 'database/local_store_key.dart', ['bp_local_store_key_v1']],
  ['access_token', 'auth/refresh_only_session.dart', ['access_token']],
  ['refresh_token', 'auth/refresh_only_session.dart', ['refresh_token']],
  [
    "sb-${Uri.parse(url).host.split('.').first}-auth-token",
    'auth/refresh_only_session.dart',
    [
      'sb-project-ref-auth-token',
      'sb-${projectRef}-auth-token',
      "sb-${url.split('.')[0]}-auth-token",
      "sb-${project['ref']}-auth-token",
    ],
  ],
  ['sync_user_id', 'auth/sync_session_fence.dart', ['sync_user_id']],
  ['sync_tenant_id', 'auth/sync_session_fence.dart', ['sync_tenant_id']],
  ['sync_organization_id', 'auth/sync_session_fence.dart', ['sync_organization_id']],
  [
    'auth_identity_',
    'auth/auth_token_store.dart',
    ['auth_identity_', 'auth_identity_principal-with-hyphens', 'auth_identity_${principalId}'],
  ],
  [
    'native_revocation_capability.',
    'auth/native_logout_port.dart',
    [
      'native_revocation_capability.',
      'native_revocation_capability.session-id',
      'native_revocation_capability.${sessionId}',
    ],
  ],
  ['sync_queue', 'offline/sync_queue_persistence.dart', ['sync_queue']],
  ['sync_queue_backup', 'offline/sync_queue_persistence.dart', ['sync_queue_backup']],
  ['sync_queue_corrupt', 'offline/sync_queue_persistence.dart', ['sync_queue_corrupt']],
  [
    'offline_operation_records_quarantine',
    'offline/sync_queue_drift_store.dart',
    ['offline_operation_records_quarantine'],
  ],
  [
    'native_offline_intent_identity.',
    'offline/lost_response_identity.dart',
    [
      'native_offline_intent_identity.',
      'native_offline_intent_identity.intent-id',
      'native_offline_intent_identity.${intentId}',
    ],
  ],
  [
    'bp_conduct_draft_key_v1:',
    'offline/conduct_draft_key_store.dart',
    [
      'bp_conduct_draft_key_v1:',
      'bp_conduct_draft_key_v1:tenant/school/principal',
      'bp_conduct_draft_key_v1:${partitionKey}',
    ],
  ],
  [
    'bp_retained_report_v1',
    'offline/pull/retained_report_client.dart',
    ['bp_retained_report_v1|partition|report-id', 'bp_retained_report_v1|${partition}|${reportId}'],
  ],
];

const RESERVED_NATIVE_KEYS = [
  'bp_local_store_key_v1',
  'access_token',
  'refresh_token',
  'sync_user_id',
  'sync_tenant_id',
  'sync_queue_future',
  'brightpath_event_cursor_v1_tenant_user',
  'update_checker_last_result',
  'update_checker_last_checked_at',
  '_brightpath_cache_version',
  '_attendance_markable',
  'known_absent',
];
const NATIVE_KEY_RULE = 'brightpath-no-native-storage-key-in-portal';

test('NK INV-SEC-070 the native-owned key census stays bound to current Dart definitions', () => {
  for (const [literal, source] of NATIVE_KEY_CENSUS) {
    const body = readFileSync(path.join(REPO_ROOT, 'apps/flutter/lib/core', source), 'utf8');
    assert.ok(
      body.includes(`'${literal}'`),
      `${source} no longer defines ${literal}; review the key census`
    );
  }
});

test('NK INV-SEC-070 the real Semgrep rule rejects every native key in portal storage and retains controls', async (t) => {
  const cases = [
    ...NATIVE_KEY_CENSUS.map(([name, , samples]) => [name, samples]),
    ['previously reserved keys', RESERVED_NATIVE_KEYS],
  ];
  const fixtures = {};
  const expected = new Map();
  for (const [index, [name, samples]] of cases.entries()) {
    const rel = `apps/portal/src/native-key-${index}.ts`;
    const statements = [];
    for (const key of samples) {
      for (const store of ['localStorage', 'sessionStorage']) {
        // Quoted interpolation expressions must remain valid source literals.
        for (const quote of ["'", '"', '`'].filter((delimiter) => !key.includes(delimiter))) {
          const literal = `${quote}${key}${quote}`;
          statements.push(
            `${store}.getItem(${literal});`,
            `${store}.setItem(${literal}, 'synthetic-value');`,
            `${store}.removeItem(${literal});`,
            `${store}[${literal}];`
          );
        }
      }
    }
    fixtures[rel] = `${statements.join('\n')}\n`;
    expected.set(name, { rel, lines: statements.map((_, i) => i + 1) });
  }
  // Keep the verifier's exact probes independent of the census/generator: a
  // future sample-list edit must not silently remove these regression cases.
  for (const [index, statement] of [
    "localStorage.getItem(`sb-${url.split('.')[0]}-auth-token`);",
    "localStorage.getItem(`sb-${project['ref']}-auth-token`);",
    'localStorage.getItem(`sb-${\n  project.ref\n}-auth-token`);',
    "sessionStorage.setItem(`sb-${\r\n  project['ref']\r\n}-auth-token`, 'synthetic-value');",
    "localStorage.removeItem(`sb-${\n  url.split('.')[0]\n}-auth-token`);",
    'sessionStorage[`sb-${\n  project.ref\n}-auth-token`];',
  ].entries()) {
    const rel = `apps/portal/src/provider-key-verifier-${index}.ts`;
    fixtures[rel] = `${statement}\n`;
    expected.set(`verifier probe: ${statement}`, { rel, lines: [1] });
  }
  // Exact/family boundaries: these are not native credentials. SEC-039 still
  // rejects their raw portal sinks; the native adapter itself remains permitted.
  fixtures['apps/portal/src/non-credential-controls.ts'] = [
    "localStorage.setItem('portal_theme', 'dark');",
    "sessionStorage.getItem('correlationId');",
    "localStorage.removeItem('sync_organization_id_label');",
    "sessionStorage['bp_local_store_key_v10'];",
    "localStorage.getItem('sb-project-ref-auth-token-label');",
    "localStorage.getItem(`sb-${url.split('.')[0]}-auth-token-label`);",
    "localStorage.getItem(`sb-${project['ref']}-auth-token-label`);",
    'localStorage.getItem(`sb-${\n  project.ref\n}-auth-token-label`);',
    'localStorage.getItem(`sb-${project.ref}-label`);\nconst suffix = `}-auth-token`;',
    "localStorage.getItem('portal_auth_identity_principal');",
    "localStorage.getItem('native_revocation_capability_label');",
    "localStorage.getItem('native_offline_intent_identity_label');",
    "localStorage.getItem('bp_conduct_draft_key_v10:partition');",
    "localStorage.getItem('bp_retained_report_v10|partition|report');",
    "localStorage.getItem('offline_operation_records_quarantine_label');",
    "const description = 'native_revocation_capability.session-id';",
  ].join('\n');
  fixtures['apps/portal/src/native-key.test.ts'] =
    "localStorage.getItem('native_revocation_capability.session-id');\n";
  fixtures['apps/flutter/lib/native_key_control.dart'] = [
    'Future<void> persist(dynamic storage, dynamic preferences) async {',
    ...NATIVE_KEY_CENSUS.flatMap(([, , samples]) =>
      samples
        .filter((key) => !key.includes('${'))
        .map((key) => `  await storage.read(key: '${key}');`)
    ),
    "  await storage.read(key: 'sb-${Uri.parse(url).host.split('.').first}-auth-token');",
    "  await preferences.setString('update_checker_last_result', '{}');",
    '}',
  ].join('\n');

  await withRepo(fixtures, async (root) => {
    // Run the checked-in config, not a JavaScript copy of its regex or a fake
    // engine. A missing Semgrep, parser error or missing scanned target fails.
    const result = spawnSync(
      'semgrep',
      [
        'scan',
        '--project-root',
        '.',
        '--disable-version-check',
        '--no-git-ignore',
        '--metrics=off',
        '--jobs=3',
        '--quiet',
        '--json',
        '--error',
        '--config',
        path.join(REPO_ROOT, '.claude/semgrep/brightpath-invariants.yml'),
        'apps/portal/src',
        'apps/flutter/lib',
      ],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 120_000,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, SEMGREP_ENABLE_VERSION_CHECK: '0', SEMGREP_SEND_METRICS: 'off' },
      }
    );
    assert.ifError(result.error);
    assert.equal(
      result.status,
      1,
      `Semgrep must reject the planted portal accesses: ${result.stderr}`
    );
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report.errors, [], 'a partial scan is not key-separation evidence');
    assert.ok(Array.isArray(report.results));
    const findings = report.results.filter(
      (finding) => finding.check_id.split('.').at(-1) === NATIVE_KEY_RULE
    );
    const scanned = new Set(report.paths.scanned);
    for (const [name, { rel, lines }] of expected) {
      await t.test(name, () => {
        assert.ok(scanned.has(rel), `Semgrep did not scan ${rel}`);
        const actual = findings
          .filter((finding) => finding.path === rel)
          .map((finding) => finding.start.line)
          .sort((a, b) => a - b);
        assert.deepEqual(actual, lines, `native key ${name} escaped the real ${NATIVE_KEY_RULE}`);
      });
    }
    for (const rel of [
      'apps/portal/src/non-credential-controls.ts',
      'apps/flutter/lib/native_key_control.dart',
    ]) {
      assert.ok(scanned.has(rel), `Semgrep did not scan the legitimate control ${rel}`);
      assert.deepEqual(
        findings.filter((finding) => finding.path === rel),
        [],
        `legitimate control rejected: ${rel}`
      );
      assert.deepEqual(
        [
          ...new Set(
            report.results
              .filter((finding) => finding.path === rel)
              .map((finding) => finding.check_id.split('.').at(-1))
          ),
        ],
        rel.endsWith('.ts') ? ['p35-browser-storage-sink-measurement'] : [],
        'Non-native key spelling never exempts a raw browser sink from ownership'
      );
    }
    assert.deepEqual(
      findings.filter((finding) => ![...expected.values()].some(({ rel }) => rel === finding.path)),
      []
    );
    t.diagnostic(
      `NK Semgrep: ${expected.size} fixture groups, ${findings.length} portal accesses rejected, 2 scanned legitimate controls, exit ${result.status}`
    );
  });
});
test('P35 sink ownership rejects key-independent browser-store probes with the real engine', async (t) => {
  const rule = 'p35-browser-storage-sink-measurement';
  const fixtures = Object.fromEntries(
    BROWSER_STORE_PROBES.map(([, statement], index) => [
      `apps/portal/src/probe-${index}.ts`,
      `${statement}\n`,
    ])
  );
  fixtures['apps/portal/src/lib/auth/durable-auth-storage.ts'] =
    'const store = globalThis.localStorage;\n';
  fixtures['apps/portal/src/owner-control.ts'] = "browserStore.setItem('colorMode', 'dark');\n";
  fixtures['apps/portal/src/probe.test.ts'] = 'localStorage.getItem(key);\n';
  fixtures['apps/flutter/lib/control.dart'] = 'final store = SecureStorage();\n';
  await withRepo(fixtures, async (root) => {
    const result = spawnSync(
      'semgrep',
      [
        'scan',
        '--project-root',
        '.',
        '--disable-version-check',
        '--no-git-ignore',
        '--metrics=off',
        '--jobs=3',
        '--quiet',
        '--json',
        '--error',
        '--config',
        process.env.P35_BROWSER_STORE_CONFIG ??
          path.join(REPO_ROOT, '.claude/semgrep/brightpath-invariants.yml'),
        'apps/portal/src',
        'apps/flutter/lib',
      ],
      { cwd: root, encoding: 'utf8', timeout: 120_000, maxBuffer: 10 * 1024 * 1024 }
    );
    assert.ifError(result.error);
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report.errors, [], 'a partial scan is not ownership evidence');
    const scanned = new Set(report.paths.scanned);
    const findings = report.results.filter((r) => r.check_id.split('.').at(-1) === rule);
    for (const [index, [name]] of BROWSER_STORE_PROBES.entries()) {
      await t.test(name, () => {
        const rel = `apps/portal/src/probe-${index}.ts`;
        assert.ok(scanned.has(rel), `unscanned probe ${rel}`);
        assert.ok(
          findings.some((r) => r.path === rel),
          `browser-store sink escaped: ${name}`
        );
      });
    }
    assert.equal(result.status, 1, `Semgrep must reject the sinks: ${result.stderr}`);
    for (const rel of [
      'apps/portal/src/lib/auth/durable-auth-storage.ts',
      'apps/portal/src/owner-control.ts',
      'apps/flutter/lib/control.dart',
    ]) {
      assert.ok(scanned.has(rel), `unscanned legitimate control ${rel}`);
      assert.deepEqual(
        findings.filter((r) => r.path === rel),
        [],
        `legitimate owner/native control rejected: ${rel}`
      );
    }
    assert.deepEqual(
      findings.filter((r) => r.path.endsWith('.test.ts')),
      []
    );
    t.diagnostic(
      `P35 sink ownership: ${BROWSER_STORE_PROBES.length} hostile shapes rejected; owner/native/test controls retained; scan_errors=${report.errors.length}`
    );
  });
});
test('P35 owner API rejects every reserved credential key at compile time without suppressions', () => {
  const keys = [
    ...new Set([
      ...NATIVE_KEY_CENSUS.flatMap(([, , samples]) => samples),
      ...RESERVED_NATIVE_KEYS,
      'auth-token',
      'id_token',
      'session_token',
      'impersonation_token',
      'supabase.auth.token',
    ]),
  ];
  const virtual = path.join(REPO_ROOT, 'scripts/p35-owner-key-probe.virtual.ts');
  const text = [
    "import { createDurableAuthStorage, browserStore } from '../apps/portal/src/lib/auth/durable-auth-storage';",
    'const durable = createDurableAuthStorage();',
    'const direct = browserStore;',
    ...keys.flatMap((key) =>
      ['durable', 'direct'].flatMap((store) => [
        `${store}.getItem(${JSON.stringify(key)});`,
        `${store}.setItem(${JSON.stringify(key)}, 'synthetic');`,
        `${store}.removeItem(${JSON.stringify(key)});`,
      ])
    ),
    "direct.getItem('colorMode'); durable.setItem('colorMode', 'dark');",
    "direct.tour('onboarding-tour-completed'); direct.userTours('refresh_token').setItem('[]');",
  ].join('\n');
  const options = {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const originalRead = host.readFile.bind(host);
  const originalExists = host.fileExists.bind(host);
  host.readFile = (file) => {
    if (file === virtual) return text;
    const original = originalRead(file);
    if (
      process.env.P35_OWNER_MUTATION === '1' &&
      file.endsWith('/lib/auth/durable-auth-storage.ts')
    ) {
      assert.ok(original.includes('export function createDurableAuthStorage() {'));
      return original.replace(
        'export function createDurableAuthStorage() {',
        'export function createDurableAuthStorage(): { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void } {'
      );
    }
    return original;
  };
  host.fileExists = (file) => file === virtual || originalExists(file);
  const program = ts.createProgram([virtual], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diagnostics.filter((d) => d.file?.fileName !== virtual),
    []
  );
  const actual = diagnostics.map((d) => [
    d.code,
    d.file.getLineAndCharacterOfPosition(d.start).line + 1,
  ]);
  assert.deepEqual(
    actual,
    keys.flatMap((_, i) => [0, 1, 2, 3, 4, 5].map((n) => [2345, 4 + i * 6 + n]))
  );
  console.log(`P35_OWNER_TYPES rejected=${keys.length * 6} credential operations suppressions=0`);
});
