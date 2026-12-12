// Spec clause: INV-SEC-230 (every outbound network call site and every cryptographic use in
// backend/src, supabase/functions, the web surfaces and the Flutter app is in a generated,
// committed inventory;
// a new site without a reviewed entry, a stale inventory, or an unreviewed weak shape fails).
//   node --test scripts/security-inventories.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { scanOutboundSites } from './lib/outbound-site-census.mjs';
import {
  CRYPTO_FINDING_REVIEW,
  CRYPTO_PATH,
  EGRESS_PATH,
  FLUTTER_EGRESS_ALLOWLIST,
  REPO_ROOT,
  WEB_EGRESS_ALLOWLIST,
  buildInventories,
  cryptoBindingsOf,
  cryptoUseOf,
  findingKey,
  scanCryptoSource,
  findingsOf,
  flutterSiteKind,
  webSiteKind,
  withoutLines,
} from './lib/security-inventory-scan.mjs';

const { egress, crypto } = buildInventories();
const committed = (path) => JSON.parse(readFileSync(join(REPO_ROOT, path), 'utf8'));
// Built at run time so the repository's secret scanner never sees a key-shaped literal here.
const FAKE_KEY = ['a9f3c1e7', 'b2d4f6a8', 'c0e2b4d6', 'f8a0c2e4'].join('');
const siteCount = (row) => row.sites.reduce((n, s) => n + s.count, 0);

describe('INV-SEC-230 egress inventory', () => {
  it('every outbound call site sits in a file with a reviewed entry', () => {
    assert.ok(egress.files.length > 0, 'the scanner found no outbound site at all');
    const unlisted = egress.files.filter((r) => !r.allowlisted).map((r) => r.file);
    assert.deepEqual(unlisted, []);
  });

  it('each reviewed file holds exactly its reviewed number of sites', () => {
    const drift = egress.files
      .filter((r) => r.allowlisted && r.reviewed_site_count !== siteCount(r))
      .map((r) => `${r.file}: reviewed ${r.reviewed_site_count}, found ${siteCount(r)}`);
    const found = new Map(egress.files.map((r) => [r.file, siteCount(r)]));
    for (const [file, entry] of Object.entries({
      ...WEB_EGRESS_ALLOWLIST,
      ...FLUTTER_EGRESS_ALLOWLIST,
    })) {
      if ((found.get(file) ?? 0) !== entry.sites)
        drift.push(`${file}: reviewed ${entry.sites}, found ${found.get(file) ?? 0}`);
      assert.ok(existsSync(join(REPO_ROOT, file)), `${file} does not exist`);
      assert.ok(entry.reason.trim().length >= 20, `${file}: reason shorter than 20 characters`);
    }
    assert.deepEqual(drift, []);
  });

  it('backend and edge rows are exactly the INV-SEC-098 census, file for file and count for count', () => {
    const census = [...scanOutboundSites().entries()].sort();
    const rows = egress.files
      .filter((r) => r.file.startsWith('backend/') || r.file.startsWith('supabase/'))
      .map((r) => [r.file, siteCount(r)])
      .sort();
    assert.deepEqual(rows, census);
  });

  it('the committed egress inventory matches a fresh scan of the source', () => {
    assert.ok(
      isDeepStrictEqual(withoutLines(committed(EGRESS_PATH)), withoutLines(egress)),
      `${EGRESS_PATH} is stale: run node scripts/security-inventories.mjs --write`
    );
  });

  it('recognises each web call shape and ignores the look-alikes', () => {
    for (const line of [
      "const r = await fetch('/api/v1/health');",
      'return globalThis.fetch(input, init);',
      'const res = await window.fetch(url);',
      'fetcher: typeof fetch = fetch,',
      'const client = axios.create({ baseURL });',
      'await axios.post(url, body);',
      'const ws = new WebSocket(url);',
      'const es = new EventSource(url);',
      'navigator.sendBeacon(url, body);',
      'export const supabase = createClient<Database>(url, key);',
      "await supabase.functions.invoke('send-email');",
    ]) {
      assert.notEqual(webSiteKind(line), null, line);
    }
    for (const line of [
      "import axios from 'axios';",
      'if (axios.isAxiosError(error)) return null;',
      "import type { InternalAxiosRequestConfig } from 'axios';",
      '// await fetch(url) in a comment',
      "if (error instanceof TypeError) return 'network'; // fetch() network failure",
      'await refetch();',
      'prefetch(query);',
    ]) {
      assert.equal(webSiteKind(line), null, line);
    }
  });

  it('recognises each Flutter call shape and ignores the look-alikes', () => {
    for (const line of [
      '    _dio = Dio(',
      '    final response = await Dio().head<void>(',
      '  DirectFileByteTransfer({Dio? dio}) : _dio = dio ?? Dio();',
      '  final client = HttpClient();',
      "  final r = await http.get(Uri.parse('https://x.example'));",
      '  final ch = WebSocketChannel.connect(uri);',
      '    await launchUrl(uri, mode: LaunchMode.externalApplication);',
      '        await Supabase.initialize(',
      '    await FirebaseMessaging.instance.requestPermission();',
      '      initializer: initializer ?? SentryFlutter.init,',
    ]) {
      assert.notEqual(flutterSiteKind(line), null, line);
    }
    for (const line of [
      "import 'package:dio/dio.dart';",
      '  final Dio _dio;',
      '  } on DioException catch (e) {',
      '  if (await canLaunchUrl(uri)) {',
      '/// Signature of [SentryFlutter.init], injectable for tests.',
      '  // Dio() in a comment',
    ]) {
      assert.equal(flutterSiteKind(line), null, line);
    }
  });
});

describe('INV-SEC-230 cryptography inventory', () => {
  it('the committed crypto inventory matches a fresh scan of the source', () => {
    assert.ok(
      isDeepStrictEqual(withoutLines(committed(CRYPTO_PATH)), withoutLines(crypto)),
      `${CRYPTO_PATH} is stale: run node scripts/security-inventories.mjs --write`
    );
  });

  it('every weak-shape finding carries a reviewed disposition', () => {
    const unreviewed = crypto.findings
      .filter((f) => f.disposition === 'UNREVIEWED')
      .map((f) => `${f.rule} ${f.file}:${f.line} ${f.code}`);
    assert.deepEqual(unreviewed, []);
    for (const [key, entry] of Object.entries(CRYPTO_FINDING_REVIEW)) {
      assert.ok(['accepted', 'open'].includes(entry.disposition), `${key}: bad disposition`);
      assert.ok(entry.reason.trim().length >= 40, `${key}: reason shorter than 40 characters`);
    }
  });

  it('no review entry outlives its finding', () => {
    const live = new Set(crypto.findings.map(findingKey));
    const stale = Object.keys(CRYPTO_FINDING_REVIEW).filter((key) => !live.has(key));
    assert.deepEqual(stale, []);
  });

  it('records the algorithm and category of each crypto shape', () => {
    const cases = [
      ["createHash('sha256').update(x)", 'hash', 'SHA256'],
      ["createHmac('sha256', secret)", 'mac', 'SHA256'],
      ["createCipheriv('aes-256-gcm', key, iv)", 'cipher', 'AES-256-GCM'],
      ['scryptSync(password, salt, 64)', 'kdf', null],
      ["const { privateKey } = generateKeyPairSync('ed25519');", 'signature', 'ED25519'],
      [
        "await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])",
        'webcrypto',
        'HMAC+SHA-256',
      ],
      ['timingSafeEqual(a, b)', 'compare', null],
      ['randomBytes(32)', 'random', null],
      ['crypto.getRandomValues(buf)', 'random', null],
      ['crypto.randomUUID()', 'random', null],
      ['Math.random()', 'random', null],
      ['rejectUnauthorized: true,', 'tls', null],
      ["minVersion: 'TLSv1.2',", 'tls', 'TLSV1.2'],
    ];
    for (const [line, category, algorithm] of cases) {
      const use = cryptoUseOf(line);
      assert.deepEqual([line, use?.category, use?.algorithm ?? null], [line, category, algorithm]);
    }
    assert.equal(cryptoUseOf('// createHash in a comment'), null);
  });

  it('records each Dart crypto shape and flags the weak Dart shapes', () => {
    const dartCases = [
      ['    sha256.convert(utf8.encode(canonical)).toString();', 'hash', 'SHA256'],
      ['  final mac = Hmac(sha256, key).convert(body);', 'mac', 'HMAC+SHA256'],
      ['    final cipher = GCMBlockCipher(AESEngine())', 'cipher', 'AES-GCM'],
      [
        '  ConductDraftCipher({Random? random}) : _random = random ?? Random.secure();',
        'random',
        null,
      ],
      ['        _random = random ?? Random(),', 'random', null],
      ['  String newMessageClientId() => _messageUuid.v4();', 'random', 'UUIDV4'],
      ["  }) => _uuid.v5(Namespace.url.value, 'attendance-commit');", 'hash', 'UUIDV5+SHA1'],
      [
        '    accessibility: KeychainAccessibility.first_unlock_this_device,',
        'key-storage',
        'KEYCHAIN:FIRST_UNLOCK_THIS_DEVICE',
      ],
      ["  return 'PRAGMA key = \"x\\'$hex\\'\"';", 'cipher', 'SQLCIPHER'],
      ['  client.badCertificateCallback = (cert, host, port) => true;', 'tls', null],
    ];
    for (const [line, category, algorithm] of dartCases) {
      const use = cryptoUseOf(line, true);
      assert.deepEqual([line, use?.category, use?.algorithm ?? null], [line, category, algorithm]);
    }
    assert.equal(cryptoUseOf('/// sha256.convert in a doc comment', true), null);

    const rulesOf = (src) => findingsOf('x.dart', src).map((f) => f.rule);
    const weak = [
      ['  final nonce = Random().nextInt(1 << 32);', 'dart-insecure-random-security-value'],
      ['  if (signature == expected) return true;', 'dart-non-constant-time-compare'],
      [
        '  final digest = Hmac(sha256, key).convert(body).toString();\n  if (digest == header) ok();',
        'dart-non-constant-time-compare',
      ],
      ['  final h = md5.convert(bytes);', 'weak-hash-or-cipher'],
      [
        '  client.badCertificateCallback = (cert, host, port) => true;',
        'tls-verification-disabled',
      ],
      [`  const signingKey = '${FAKE_KEY}';`, 'hard-coded-key-material'],
    ];
    for (const [src, rule] of weak)
      assert.ok(rulesOf(src).includes(rule), `${rule} missed: ${src}`);
    const safe = [
      '        _random = random ?? Random(),\n  delay = Duration(milliseconds: _random.nextInt(501)); // jitter',
      '  final key = List<int>.generate(32, (_) => Random.secure().nextInt(256));',
      '  if (signature == null) return false;',
      '  final h = sha256.convert(bytes);',
      "  const supabaseBuildUrl = String.fromEnvironment('SUPABASE_URL');",
    ];
    for (const src of safe) assert.deepEqual([src, rulesOf(src)], [src, []]);
    // The JS-only rules never read Dart, and the Dart rules never read TypeScript.
    assert.deepEqual(findingsOf('x.dart', 'const token = Math.random().toString(36);'), []);
    assert.deepEqual(findingsOf('x.ts', '  final nonce = Random().nextInt(9);'), []);
  });

  it('flags each weak shape and leaves its safe form alone', () => {
    const rulesOf = (src) => findingsOf('x.ts', src).map((f) => f.rule);
    const weak = [
      ['const token = Math.random().toString(36).slice(2);', 'math-random-security-value'],
      ['if (signature !== expected) throw new Error();', 'non-constant-time-compare'],
      [
        "const mac = createHmac('sha256', key).update(body).digest('hex');\nif (mac === header) ok();",
        'mac-output-compared-with-equals',
      ],
      ["const h = createHash('md5').update(x).digest('hex');", 'weak-hash-or-cipher'],
      ["createCipheriv('aes-128-ecb', key, null);", 'weak-hash-or-cipher'],
      ['const agent = new Agent({ rejectUnauthorized: false });', 'tls-verification-disabled'],
      ["process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';", 'tls-verification-disabled'],
      [`const signingKey = '${FAKE_KEY}';`, 'hard-coded-key-material'],
    ];
    for (const [src, rule] of weak)
      assert.ok(rulesOf(src).includes(rule), `${rule} missed: ${src}`);
    const safe = [
      'const delay = base + Math.random() * jitter;',
      'if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new Error();',
      'if (row.request_digest !== digest) throw conflict();',
      "if (sig.algorithm !== key.algorithm) return 'SIGNATURE_INVALID';",
      "const h = createHash('sha256').update(x).digest('hex');",
      'const agent = new Agent({ rejectUnauthorized: true });',
      "const signingKey = process.env.SIGNING_KEY ?? '';",
      "export const AUTH_HOOK_SECRET_ENV = 'AUTH_HOOK_SECRET';",
      '<TableRow key={row.id || Math.random()}>',
    ];
    for (const src of safe) assert.deepEqual([src, rulesOf(src)], [src, []]);
  });
});

describe('INV-SEC-230 crypto scanner resolution', () => {
  const usesOf = (src) =>
    src
      .split('\n')
      .map((line) => cryptoUseOf(line, false, cryptoBindingsOf(src)))
      .filter(Boolean)
      .map((u) => `${u.category}:${u.operation}`);

  it('classifies sign and verify through named imports, aliases, namespaces and require', () => {
    const cases = [
      [
        "import { verify as verifyBytes } from 'node:crypto';\nverifyBytes(null, b, k, s);",
        ['signature:node-sign-verify'],
      ],
      ["import { sign } from 'crypto';\nsign(null, b, k);", ['signature:node-sign-verify']],
      [
        "import {\n  createPublicKey,\n  verify as v,\n} from 'node:crypto';\nv(null, b, k, s);",
        ['signature:node-sign-verify'],
      ],
      [
        "import * as nc from 'node:crypto';\nnc.verify(null, b, k, s);",
        ['signature:node-sign-verify'],
      ],
      [
        "const { sign: signBytes } = require('node:crypto');\nsignBytes(null, b, k);",
        ['signature:node-sign-verify'],
      ],
      ["const { sign } = require('crypto');\nsign(null, b, k);", ['signature:node-sign-verify']],
      ["import { createHash as ch } from 'node:crypto';\nch('md5');", ['hash:createHash']],
    ];
    for (const [src, expected] of cases) assert.deepEqual([src, usesOf(src)], [src, expected]);
  });

  it('does not classify look-alikes: other modules, member calls, type imports', () => {
    const cases = [
      "import { verify } from 'jsonwebtoken';\nverify(token, key);",
      "import { verify as verifyBytes } from './local-crypto';\nverifyBytes(a);",
      "import { sign } from 'node:crypto';\nobj.sign(payload, key);",
      "import type { verify } from 'node:crypto';\nverify(a);",
      'function verify(a) { return a; }\nverify(1);',
    ];
    for (const src of cases) assert.deepEqual([src, usesOf(src)], [src, []]);
  });

  it('INV-SEC-230 records every distinct operation on one line, not only the first', () => {
    const src =
      "import { verify, createPublicKey } from 'node:crypto';\nexport const ok = verify(null, bytes, createPublicKey(pem), sig);\n";
    const { row } = scanCryptoSource('backend/src/x.ts', src);
    assert.deepEqual(row?.uses.map((u) => `${u.category}:${u.operation}`).sort(), [
      'signature:key-generation',
      'signature:node-sign-verify',
    ]);
  });

  it('INV-SEC-230 the committed inventory lists both operations of transcript-signature verify', () => {
    const row = committed(CRYPTO_PATH).files.find(
      (f) => f.file === 'backend/src/grades/transcript-signature.helper.ts'
    );
    const ops = (row?.uses ?? []).map((u) => `${u.category}:${u.operation}`);
    assert.ok(ops.includes('signature:key-generation'), 'createPublicKey dropped');
    assert.ok(ops.includes('signature:node-sign-verify'), 'verify dropped');
  });

  it('INV-SEC-230 resolves a named default import, comments in braces, and ignores commented imports', () => {
    const live = [
      "import { default as c } from 'node:crypto';\nc.verify(null, b, k, s);",
      "import {\n  verify as v, // the signature check\n  /* unused */ createHash,\n} from 'node:crypto';\nv(null, b, k, s);",
      "import { verify /* alias follows */ as v } from 'node:crypto';\nv(null, b, k, s);",
      "const { default: c } = require('node:crypto');\nc.verify(null, b, k, s);",
    ];
    for (const src of live)
      assert.ok(usesOf(src).includes('signature:node-sign-verify'), `not resolved: ${src}`);
    const dead = [
      "// import { verify } from 'node:crypto';\nimport { verify } from 'jsonwebtoken';\nverify(token, key);",
      "/* import { verify } from 'node:crypto'; */\nimport { verify } from 'jsonwebtoken';\nverify(token, key);",
    ];
    for (const src of dead) assert.deepEqual([src, usesOf(src)], [src, []]);
    const quoted =
      "const s = '// not a comment';\nimport { verify } from 'node:crypto';\nverify(null, b, k, sig);";
    assert.ok(usesOf(quoted).includes('signature:node-sign-verify'));
  });

  it('the real aliased verify in client-support-policy is listed in the committed crypto inventory', () => {
    const row = committed(CRYPTO_PATH).files.find(
      (f) => f.file === 'backend/src/common/client-support-policy.helper.ts'
    );
    assert.ok(
      row?.uses.some((u) => u.category === 'signature' && u.operation === 'node-sign-verify'),
      'verifyBytes call not listed'
    );
  });

  it('a scanned file with only an aliased verify call gets a signature row', () => {
    const src =
      "import { verify as verifyBytes } from 'node:crypto';\nexport const ok = (b, k, s) => verifyBytes(null, b, k, s);\n";
    const { row } = scanCryptoSource('backend/src/x.ts', src);
    assert.deepEqual(
      row?.uses.map((u) => `${u.category}:${u.operation}`),
      ['signature:node-sign-verify']
    );
  });

  it('a file whose only weak shape is a signature comparison still yields a finding', () => {
    const only = 'export const ok = (signature, expected) => signature === expected;\n';
    const { row, findings } = scanCryptoSource('backend/src/x.ts', only);
    assert.equal(row, null);
    assert.deepEqual(
      findings.map((f) => f.rule),
      ['non-constant-time-compare']
    );
  });
});

describe('INV-SEC-230 staleness comparison', () => {
  const clone = (doc) => JSON.parse(JSON.stringify(doc));
  it('fails on a new crypto kind or a new egress site, and ignores line drift and repeat calls', () => {
    const c = clone(crypto);
    c.files[0].uses.push({
      category: 'hash',
      operation: 'createHash',
      algorithm: 'MD5',
      count: 1,
      lines: [1],
    });
    assert.equal(
      isDeepStrictEqual(withoutLines(c), withoutLines(crypto)),
      false,
      'new crypto kind hidden'
    );

    const repeat = clone(crypto);
    repeat.files[0].uses[0].count += 1;
    repeat.files[0].uses[0].lines.push(99_999);
    assert.ok(
      isDeepStrictEqual(withoutLines(repeat), withoutLines(crypto)),
      'repeat call of a listed kind failed'
    );

    const newFile = clone(crypto);
    newFile.files.push({
      file: 'backend/src/new.ts',
      surface: 'backend',
      uses: [],
      key_sources: [],
    });
    assert.equal(
      isDeepStrictEqual(withoutLines(newFile), withoutLines(crypto)),
      false,
      'new crypto file hidden'
    );

    const e = clone(egress);
    e.files[0].sites[0].count += 1;
    assert.equal(
      isDeepStrictEqual(withoutLines(e), withoutLines(egress)),
      false,
      'extra egress site hidden'
    );
  });
});
