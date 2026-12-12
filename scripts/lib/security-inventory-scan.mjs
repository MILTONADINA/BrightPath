// INV-SEC-230 egress and cryptography inventory scanners.
//
// Both inventories are generated from the source, never typed by hand:
//   node scripts/security-inventories.mjs --write   regenerate docs/security/inventories/*
//   node scripts/security-inventories.mjs --check   fail when the committed files are stale
// scripts/security-inventories.test.mjs is the gate.
//
// Egress: backend/src and supabase/functions are scanned with the INV-SEC-098 census scanner
// itself (scripts/lib/outbound-site-census.mjs), so the inventory and the census cannot
// disagree about what an outbound site is. The portal and marketing web surfaces are scanned
// with WEB_SITE_PATTERNS below and reviewed in WEB_EGRESS_ALLOWLIST. Flutter (Dart) is not in
// scope of this scanner and the inventory says so.
//
// Crypto: every hashing, MAC, cipher, key-derivation, signature, random, constant-time compare
// and TLS-setting use in the same four trees, with the algorithm read from the call and the key
// sources read from the environment keys the file reads. FINDING_RULES flag weak shapes; each
// finding must carry a reviewed disposition in CRYPTO_FINDING_REVIEW or the gate fails.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  ALLOWLIST as CENSUS_ALLOWLIST,
  GUARDED_CONSUMERS,
  REPO_ROOT,
  SCAN_ROOTS as CENSUS_ROOTS,
  SITE_PATTERNS,
  isSiteLine,
  walk as censusWalk,
} from './outbound-site-census.mjs';

export { REPO_ROOT };

export const WEB_ROOTS = [
  'apps/portal/src',
  'apps/portal/functions',
  'apps/portal/public',
  'apps/marketing',
  'packages/shared/src',
];
/** The native app (Dart). Generated Drift, freezed, json and l10n outputs hold no call or crypto site. */
export const FLUTTER_ROOTS = ['apps/flutter/lib'];
export const CRYPTO_ROOTS = [...CENSUS_ROOTS, ...WEB_ROOTS, ...FLUTTER_ROOTS];
export const NOT_SCANNED = [
  'packages/dart-sdk and other generated OpenAPI clients: generated code is regenerated, never hand-edited (CLAUDE.md rule 4); the app constructs every transport they use in apps/flutter/lib',
  'native platform code under apps/flutter/android and apps/flutter/ios (plugin-owned)',
];

const SKIP_DIRS = new Set([
  'node_modules',
  'testing',
  '__tests__',
  '__mocks__',
  'test',
  'tests',
  '.next',
  'dist',
  'build',
  'coverage',
  'public',
]);
const WEB_TEST_FILE =
  /\.(?:spec|test|e2e-spec|stories|fixture|spec-helper)\.(?:[cm]?[jt]sx?)$|_test\.ts$|\.d\.ts$/;
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
/** Generated files are never hand-edited (CLAUDE.md rule 4) and hold no call or crypto site. */
const GENERATED = [/^apps\/portal\/src\/integrations\/supabase\/types\.ts$/];

function walkWeb(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
      walkWeb(full, out);
    } else if (SOURCE_EXT.test(entry.name) && !WEB_TEST_FILE.test(entry.name)) {
      out.push(full);
    }
  }
}

const DART_GENERATED = /\.(?:g|freezed|drift|mocks|gr|config)\.dart$/;

function walkDart(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name === 'app_localizations_generated') continue;
      walkDart(full, out);
    } else if (entry.name.endsWith('.dart') && !DART_GENERATED.test(entry.name)) {
      out.push(full);
    }
  }
}

const rel = (abs) => relative(REPO_ROOT, abs).split(sep).join('/');

function filesUnder(roots, mode) {
  const files = [];
  const walker = { census: censusWalk, web: walkWeb, dart: walkDart }[mode];
  for (const root of roots) walker(join(REPO_ROOT, root), files);
  return files
    .map(rel)
    .filter((f) => !GENERATED.some((re) => re.test(f)))
    .sort();
}

export function surfaceOf(file) {
  if (file.startsWith('backend/src/queues/')) return 'backend-worker';
  if (file.startsWith('backend/')) return 'backend';
  if (file.startsWith('supabase/functions/')) return 'edge-function';
  if (file.startsWith('apps/portal/functions/')) return 'portal-edge-proxy';
  if (file.startsWith('apps/portal/')) return 'portal';
  if (file.startsWith('apps/marketing/')) return 'marketing';
  if (file.startsWith('packages/shared/')) return 'shared-web-client';
  if (file.startsWith('apps/flutter/')) return 'flutter';
  return 'other';
}

const isCommentLine = (line) => /^(?:\/\/|\/\*|\*)/.test(line.trim());

/** Environment / configuration keys a file reads, by any of the repo's access shapes. */
const ENV_READ = [
  /process\.env\.([A-Z][A-Z0-9_]+)/g,
  /process\.env\[\s*['"]([A-Z][A-Z0-9_]+)['"]\s*\]/g,
  /Deno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]+)['"]/g,
  /import\.meta\.env\.([A-Z][A-Z0-9_]+)/g,
  /\b(?:config|configService|this\.config|this\.configService)\.(?:get|getOrThrow)(?:<[^>]*>)?\(\s*['"]([A-Z][A-Z0-9_]+)['"]/g,
  /\b(?:readEnv|requireEnv|optionalEnv|env)\(\s*['"]([A-Z][A-Z0-9_]+)['"]/g,
  /\benv\.([A-Z][A-Z0-9_]{2,})\b/g,
];
/** Dart compile-time defines, which may wrap onto the next line. */
const DART_DEFINE = /\b(?:String|bool|int)\.fromEnvironment\(\s*['"]([A-Z][A-Z0-9_]+)['"]/g;
const DESTINATION_KEY =
  /URL|URI|HOST|ENDPOINT|ORIGIN|BASE|DOMAIN|PORT|REGION|ENVIRONMENT|SANDBOX|SMTP|DSN/;
const KEY_SOURCE_KEY =
  /KEY|SECRET|SALT|PEPPER|TOKEN|PRIVATE|CERT|PASSWORD|PASSPHRASE|SIGNING|HMAC|JWK/;

export function envKeysOf(source) {
  const keys = new Set();
  for (const line of source.split('\n')) {
    if (isCommentLine(line)) continue;
    for (const re of ENV_READ) for (const m of line.matchAll(re)) keys.add(m[1]);
  }
  const code = source
    .split('\n')
    .filter((line) => !isCommentLine(line))
    .join('\n');
  for (const m of code.matchAll(DART_DEFINE)) keys.add(m[1]);
  return [...keys].sort();
}

/** Literal https?:// hosts written in executable (non-comment) lines. */
export function literalHostsOf(source) {
  const hosts = new Set();
  for (const line of source.split('\n')) {
    if (isCommentLine(line)) continue;
    for (const m of line.matchAll(
      /\b(wss?|https?):\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,}|localhost|127\.0\.0\.1)(?::\d+)?/gi
    )) {
      hosts.add(`${m[1].toLowerCase()}://${m[2].toLowerCase()}`);
    }
  }
  return [...hosts].sort();
}

// ---------------------------------------------------------------------------------------------
// Egress
// ---------------------------------------------------------------------------------------------

const CENSUS_KIND = [
  'fetch',
  'axios-or-nest-http',
  'provider-deadline-transport',
  'node-http-tls-udp',
  'node-net-socket',
  'smtp-transport',
  'provider-sdk',
  'provider-sdk',
  'websocket-or-raw-socket',
];

/** Web surfaces: outbound shapes a browser or the Next.js server can open. */
export const WEB_SITE_PATTERNS = [
  ['fetch', /(?<![\w.#$])(?:globalThis\.|window\.)?fetch\s*\(|=\s*fetch\b(?!\s*[:(])/],
  ['axios', /\baxios(?:\.(?:create|get|post|put|patch|delete|head|request))?\s*\(/],
  ['xhr-websocket-sse', /\bnew (?:WebSocket|EventSource|XMLHttpRequest)\s*\(/],
  ['beacon', /\bnavigator\.sendBeacon\s*\(/],
  ['supabase-client', /\bcreateClient\s*(?:<[^>]*>)?\s*\(|\.functions\.invoke\s*\(/],
];

const stripTrailingComment = (line) => line.replace(/(^|[^:'"`])\/\/.*$/, '$1');

export function webSiteKind(line) {
  if (isCommentLine(line)) return null;
  const code = stripTrailingComment(line);
  for (const [kind, re] of WEB_SITE_PATTERNS) if (re.test(code)) return kind;
  return null;
}

function censusSiteKind(line) {
  const i = SITE_PATTERNS.findIndex((re) => re.test(line));
  return CENSUS_KIND[i] ?? 'outbound';
}

/**
 * Reviewed web-surface egress. Portal production traffic is same-origin through the BFF
 * (ADR-005); anything else must be named here with the browser CSP connect-src entry or the
 * backend capability that authorises it. A new web site outside this list fails INV-SEC-230.
 */
const w = (sites, control, reason) => ({ sites, control, reason });
const SAME_ORIGIN =
  'same-origin request to the portal BFF (/api) under ADR-005; no third-party host';
const BFF_CLIENT =
  'ADR-005 web-session client: default transport is globalThis.fetch on same-origin /api paths with credentials: include; no absolute URL is accepted';
const CAPABILITY =
  'PUT of file bytes to the one-purpose, short-lived Storage capability URL the NestJS reservation just issued (CLAUDE.md rule 3); the portal never chooses the host';
export const WEB_EGRESS_ALLOWLIST = {
  'packages/shared/src/api/client.ts': w(
    1,
    'same-origin',
    'axios.create for the shared authenticated API client; the portal passes the same-origin BFF base and bff-transport refuses an absolute url or baseURL (BffCrossOriginRequestError)'
  ),
  'apps/portal/src/lib/api/backend-api-client.ts': w(
    1,
    'same-origin',
    `session health probe on WEB_SESSION_BASE; ${SAME_ORIGIN}`
  ),
  'apps/portal/src/lib/auth/session-roles.ts': w(
    1,
    'same-origin',
    `roles read on backendApi baseURL (default /api/v1); ${SAME_ORIGIN}`
  ),
  'apps/portal/src/hooks/queries/useBackendHealth.ts': w(
    2,
    'same-origin',
    `literal /api/v1/health and /api/v1/version; ${SAME_ORIGIN}`
  ),
  'apps/portal/src/lib/offlineMode.ts': w(
    1,
    'same-origin',
    `literal /api/v1/health reachability probe; ${SAME_ORIGIN}`
  ),
  'apps/portal/src/components/auth-ceremonies/mfa/mfa-transport.ts': w(
    1,
    'same-origin',
    `MFA ceremony on /api/v1/auth/mfa/{action} through the BFF cookie session; ${SAME_ORIGIN}`
  ),
  'apps/portal/src/lib/bff/bff-session-client.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/bff/web-session/client.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/bff-ceremonies-client.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/bff-elevation.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/bff-principal-data.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/bff-session-deps.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/bff-sessions-client.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/web-session/invitation-setup-client.ts': w(1, 'same-origin', BFF_CLIENT),
  'apps/portal/src/lib/bff/api-proxy.ts': w(
    1,
    'platform-config',
    'Cloudflare Pages same-origin /api proxy (INV-SEC-049): forwards to the operator BACKEND_ORIGIN variable, path and query kept; never a request-chosen host'
  ),
  'apps/portal/src/lib/api/file-reservation.ts': w(1, 'backend-capability', CAPABILITY),
  'apps/portal/src/lib/storage/storageService.ts': w(1, 'backend-capability', CAPABILITY),
  'apps/portal/src/components/files/durable-upload/durableFileUploadApi.ts': w(
    1,
    'backend-capability',
    CAPABILITY
  ),
  'apps/portal/src/lib/image-optimization.ts': w(
    1,
    'not-network',
    'fetch of an in-memory data: URL (the WebP probe image) to get a Blob; the cloudinary literal in the file is an image URL builder, not a call'
  ),
  'apps/portal/src/integrations/supabase/client.ts': w(
    2,
    'csp-connect-src',
    'generated supabase-js browser client on operator VITE_SUPABASE_URL, the Supabase host in the portal CSP connect-src; direct browser Auth is the documented ADR-005 release blocker (TECH_DEBT ARCH-1), not an accepted final design'
  ),
  'apps/portal/src/lib/websocket.ts': w(
    1,
    'unwired',
    'WebSocketClient has no non-test constructor; a caller must bring a reviewed URL that the portal CSP connect-src admits before this opens anything'
  ),
};

/** Native app: transports and SDKs that open a connection or hand a URL to the platform. */
export const FLUTTER_SITE_PATTERNS = [
  ['dio', /\bDio\s*\(/],
  [
    'dart-http-client',
    /\b(?:HttpClient|IOClient)\s*\(|\bhttp\.(?:get|post|put|patch|delete|head|read|send)\s*\(/,
  ],
  ['websocket', /\b(?:WebSocketChannel|WebSocket)\.connect\s*\(/],
  ['external-url-launch', /\blaunchUrl(?:String)?\s*\(/],
  [
    'provider-sdk',
    /\bSupabase\.initialize\s*\(|\bSupabaseClient\s*\(|\bFirebaseMessaging\.instance\b|\bSentryFlutter\.init\b/,
  ],
];

export function flutterSiteKind(line) {
  if (isCommentLine(line)) return null;
  const code = stripTrailingComment(line);
  for (const [kind, re] of FLUTTER_SITE_PATTERNS) if (re.test(code)) return kind;
  return null;
}

/**
 * Reviewed native egress. `config` names the build define that sets the destination when the
 * file reads it through a helper defined elsewhere.
 */
const n = (sites, control, reason, config = []) => ({ sites, control, reason, config });
const API_TRANSPORT =
  'Dio on configuredApiBaseUrl() (API_BASE_URL define, production default the NestJS backend), which requireTrustedHttpsEndpoint restricts to HTTPS with no userinfo, query or fragment';
export const FLUTTER_EGRESS_ALLOWLIST = {
  'apps/flutter/lib/core/api/api_client.dart': n(1, 'api-base-url', API_TRANSPORT, [
    'API_BASE_URL',
  ]),
  'apps/flutter/lib/core/auth/native_session_binding.dart': n(
    1,
    'api-base-url',
    'revoke-only capability transport on requireTrustedHttpsEndpoint(baseUrl ?? configuredApiBaseUrl()); carries no bearer token',
    ['API_BASE_URL']
  ),
  'apps/flutter/lib/core/offline/connectivity_monitor.dart': n(
    1,
    'api-base-url',
    'HEAD of the backend health endpoint derived from configuredApiBaseUrl(), to tell real connectivity from a captive network',
    ['API_BASE_URL']
  ),
  'apps/flutter/lib/core/network/authenticated_redirect_follow.dart': n(
    1,
    'api-base-url',
    'bare Dio that reuses the authenticated adapter with followRedirects off and strips credentials before following a redirect hop; it never picks a host itself'
  ),
  'apps/flutter/lib/core/api/native_session_refresh.dart': n(
    1,
    'supabase-auth',
    'refresh-token exchange at the Supabase Auth token endpoint on SUPABASE_URL (validateSupabaseBuildConfig checks it first); the native session authority under ADR-012, native profile disabled',
    ['SUPABASE_URL']
  ),
  'apps/flutter/lib/app_bootstrap.dart': n(
    1,
    'supabase-auth',
    'supabase_flutter initialised on SUPABASE_URL with the publishable key for native Auth only; business data goes through NestJS (CLAUDE.md rule 3)',
    ['SUPABASE_URL']
  ),
  'apps/flutter/lib/core/services/file_upload_http.dart': n(
    1,
    'backend-capability',
    'bare Dio for the PUT of file bytes to the short-lived Storage capability URL the NestJS reservation issued; no auth or logging interceptor'
  ),
  'apps/flutter/lib/features/files/data/file_reservation_dio_transport.dart': n(
    1,
    'backend-capability',
    'DirectFileByteTransfer: bare Dio PUT to the backend-issued Storage capability URL; errors are re-thrown without the URL'
  ),
  'apps/flutter/lib/core/notifications/push_notification_service.dart': n(
    5,
    'provider-sdk',
    'Firebase Cloud Messaging SDK (permission, token, refresh, initial message); gated by the push provider admission profile'
  ),
  'apps/flutter/lib/core/notifications/push_unregister.dart': n(
    2,
    'provider-sdk',
    'Firebase Cloud Messaging getToken/deleteToken during sign-out so the device stops receiving pushes'
  ),
  'apps/flutter/lib/core/monitoring/sentry_service.dart': n(
    1,
    'provider-sdk',
    'Sentry SDK initialised only when the SENTRY_DSN define is set; the DSN host is the destination',
    ['SENTRY_DSN']
  ),
  'apps/flutter/lib/core/update/update_launch.dart': n(
    1,
    'external-browser',
    'hands the store or update URL from the update check to the OS browser (LaunchMode.externalApplication); the app itself sends nothing'
  ),
};

export function scanEgress() {
  const rows = [];
  const add = (file, source, sites, review) => {
    rows.push({
      file,
      surface: surfaceOf(file),
      sites,
      literal_hosts: literalHostsOf(source),
      config_keys: [
        ...new Set([
          ...envKeysOf(source).filter((k) => DESTINATION_KEY.test(k)),
          ...(review?.config ?? []),
        ]),
      ].sort(),
      allowlisted: Boolean(review),
      control: review?.control ?? 'UNLISTED',
      reason: review?.reason ?? null,
      reviewed_site_count: review?.sites ?? null,
    });
  };
  for (const file of filesUnder(CENSUS_ROOTS, 'census')) {
    const source = readFileSync(join(REPO_ROOT, file), 'utf8');
    const lines = source.split('\n').filter(isSiteLine);
    if (lines.length === 0) continue;
    const entry = CENSUS_ALLOWLIST[file];
    add(
      file,
      source,
      groupSites(lines, censusSiteKind),
      entry && {
        control: `INV-SEC-098:${entry.kind}`,
        reason: entry.reason,
        sites: entry.sites,
      }
    );
  }
  for (const file of filesUnder(WEB_ROOTS, 'web')) {
    const source = readFileSync(join(REPO_ROOT, file), 'utf8');
    const lines = source.split('\n').filter((l) => webSiteKind(l));
    if (lines.length === 0) continue;
    add(file, source, groupSites(lines, webSiteKind), WEB_EGRESS_ALLOWLIST[file]);
  }
  for (const file of filesUnder(FLUTTER_ROOTS, 'dart')) {
    const source = readFileSync(join(REPO_ROOT, file), 'utf8');
    const lines = source.split('\n').filter((l) => flutterSiteKind(l));
    if (lines.length === 0) continue;
    add(file, source, groupSites(lines, flutterSiteKind), FLUTTER_EGRESS_ALLOWLIST[file]);
  }
  const guarded = GUARDED_CONSUMERS.map((file) => ({
    file,
    surface: surfaceOf(file),
    control: 'INV-SEC-098:guarded-consumer',
    reason:
      'tenant- or caller-influenced destination; reaches the network only through vetProviderEgress / providerEgressGet / the pinned webhook transport',
  }));
  return { rows, guarded_consumers: guarded };
}

function groupSites(lines, kindOf) {
  const counts = new Map();
  for (const line of lines) {
    const key = `${kindOf(line)}\u0000${line.trim().slice(0, 160)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => {
      const [kind, code] = key.split('\u0000');
      return { kind, code, count };
    })
    .sort((a, b) => (a.kind + a.code).localeCompare(b.kind + b.code));
}

// ---------------------------------------------------------------------------------------------
// Cryptography
// ---------------------------------------------------------------------------------------------

/** [category, operation, pattern]; every pattern matching a line is a use of that line. */
export const CRYPTO_PATTERNS = [
  ['tls', 'reject-unauthorized', /\brejectUnauthorized\s*:/],
  ['tls', 'process-tls-override', /NODE_TLS_REJECT_UNAUTHORIZED/],
  [
    'tls',
    'tls-version-or-ciphers',
    /\b(?:minVersion|maxVersion|secureProtocol|ciphers)\s*:\s*['"`]/,
  ],
  ['tls', 'server-identity', /\bcheckServerIdentity\s*[:(]/],
  ['compare', 'timing-safe-equal', /\btimingSafeEqual\s*\(/],
  ['hash', 'createHash', /\bcreateHash\s*\(/],
  ['mac', 'createHmac', /\bcreateHmac\s*\(/],
  ['cipher', 'createCipheriv', /\bcreate(?:Cipheriv|Decipheriv)\s*\(/],
  ['cipher', 'legacy-createCipher', /\bcreate(?:Cipher|Decipher)\s*\(/],
  ['kdf', 'scrypt', /\bscrypt(?:Sync)?\s*\(/],
  ['kdf', 'pbkdf2', /\bpbkdf2(?:Sync)?\s*\(/],
  ['kdf', 'hkdf', /\bhkdf(?:Sync)?\s*\(/],
  ['kdf', 'password-hash', /\b(?:bcrypt|bcryptjs|argon2)\.(?:hash|compare|verify)\w*\s*\(/],
  ['signature', 'node-sign-verify', /\bcreate(?:Sign|Verify)\s*\(|\bcrypto\.(?:sign|verify)\s*\(/],
  [
    'signature',
    'key-generation',
    /\bgenerateKeyPair(?:Sync)?\s*\(|\bcreate(?:Private|Public|Secret)Key\s*\(/,
  ],
  [
    'signature',
    'jwt',
    /\bjwt\.(?:sign|verify)\s*\(|\b(?:jwtVerify|compactVerify|importJWK|importSPKI|importPKCS8|createRemoteJWKSet)\s*\(|\bnew SignJWT\s*\(/,
  ],
  [
    'webcrypto',
    'subtle',
    /\b(?:crypto\.)?subtle\.(?:digest|sign|verify|encrypt|decrypt|importKey|exportKey|deriveKey|deriveBits|generateKey|wrapKey|unwrapKey)\s*\(/,
  ],
  ['random', 'math-random', /\bMath\.random\s*\(/],
  [
    'random',
    'csprng-bytes',
    /\brandomBytes\s*\(|\bgetRandomValues\s*\(|\brandomFill(?:Sync)?\s*\(/,
  ],
  ['random', 'csprng-int', /\brandomInt\s*\(/],
  ['random', 'csprng-uuid', /\brandomUUID\s*\(|\bfrom ['"]uuid['"]/],
];

const ALGORITHM =
  /['"`](sha-?(?:1|224|256|384|512)|sha3-\d+|md5|md4|ripemd\d*|aes-\d+-(?:gcm|cbc|ctr|ecb|ccm)|aes-(?:gcm|cbc|ctr|kw)|chacha20-poly1305|des(?:-ede3)?(?:-cbc)?|rc4|hmac|ecdsa|ed25519|ed448|x25519|rsa-pss|rsassa-pkcs1-v1_5|rsa-oaep|rsa|ec|pbkdf2|hkdf|hs256|hs384|hs512|rs256|es256|eddsa|tlsv1(?:\.[0-3])?)['"`]/gi;

/**
 * Dart (package:crypto, pointycastle, uuid, dart:math, flutter_secure_storage, dart:io TLS).
 * [category, operation, pattern, algorithm]: a string algorithm is fixed; a function reads it
 * from the match.
 */
const upper = (m) => m[1].toUpperCase();
export const DART_CRYPTO_PATTERNS = [
  ['tls', 'bad-certificate-callback', /\bbadCertificateCallback\b/, null],
  ['tls', 'security-context', /\bSecurityContext\s*\(/, null],
  ['tls', 'http-overrides', /\bHttpOverrides\b|\bcreateHttpClient\b|\bonHttpClientCreate\b/, null],
  [
    'mac',
    'hmac',
    /\bHmac\s*\(\s*(sha1|sha224|sha256|sha384|sha512|md5)\b/,
    (m) => `HMAC+${upper(m)}`,
  ],
  ['hash', 'digest', /\b(sha1|sha224|sha256|sha384|sha512|md5)\.convert\s*\(/, upper],
  ['hash', 'uuid-v5', /\.v5\s*\(/, 'UUIDV5+SHA1'],
  [
    'cipher',
    'aead',
    /\bGCMBlockCipher\s*\(|\bChaCha20Poly1305\s*\(/,
    (m) => (/GCM/.test(m[0]) ? 'AES-GCM' : 'CHACHA20-POLY1305'),
  ],
  [
    'cipher',
    'block-cipher',
    /\b(?:CBCBlockCipher|ECBBlockCipher|CTRStreamCipher|PaddedBlockCipherImpl)\s*\(/,
    (m) => m[0].replace(/\W/g, '').toUpperCase(),
  ],
  ['cipher', 'sqlcipher-key', /PRAGMA\s+key\b|\bsqlcipher\b/i, 'SQLCIPHER'],
  [
    'kdf',
    'pointycastle-kdf',
    /\b(PBKDF2KeyDerivator|HKDFKeyDerivator|Scrypt|Argon2BytesGenerator)\s*\(/,
    upper,
  ],
  ['signature', 'pointycastle-signer', /\b(RSASigner|ECDSASigner|Ed25519Signer)\s*\(/, upper],
  ['random', 'csprng', /\bRandom\.secure\s*\(/, null],
  ['random', 'dart-math-random', /\bRandom\s*\(\s*\d*\s*\)/, null],
  ['random', 'uuid-v4', /\.v4\s*(?:\(|\b(?!\())/, 'UUIDV4'],
  [
    'key-storage',
    'flutter-secure-storage',
    /\bFlutterSecureStorage\s*\(|\bKeychainAccessibility\.(\w+)/,
    (m) => (m[1] ? `KEYCHAIN:${m[1].toUpperCase()}` : null),
  ],
];

const CRYPTO_MODULE = String.raw`['"](?:node:)?crypto['"]`;
const CRYPTO_IMPORT = new RegExp(
  String.raw`\bimport\s+(?!type\b)([^;'"]*?)\s*\bfrom\s*${CRYPTO_MODULE}`,
  'g'
);
const CRYPTO_REQUIRE = new RegExp(
  String.raw`\b(?:const|let|var)\s+(\{[^}]*\}|[\w$]+)\s*=\s*(?:await\s+import|require)\s*\(\s*${CRYPTO_MODULE}\s*\)`,
  'g'
);

/**
 * Blanks line and block comments so a commented-out import is not read as a live binding and a
 * comment inside `import { a, /* c *\/ b }` cannot hide a specifier. String literals ('', "", ``)
 * are copied through so `'// x'` is not mistaken for a comment; newlines are kept.
 * Boundary: it does not understand regex literals or `${ }` nesting inside template strings, so a
 * quote character inside a regex literal can shift string state for the rest of the file.
 */
export function stripJsComments(source) {
  let out = '';
  for (let i = 0; i < source.length;) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += ' ' + source.slice(i, stop).replace(/[^\n]/g, '');
      i = stop;
    } else if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== c && (c === '`' || source[j] !== '\n')) {
        j += source[j] === '\\' ? 2 : 1;
      }
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

/**
 * Local names under which a file binds node:crypto: `names` maps a local identifier to the
 * exported function it aliases (`import { verify as verifyBytes }`, `const { sign } = require(...)`),
 * `namespaces` holds default, namespace and whole-module bindings (`import * as nc`,
 * `import { default as c }`, `const c = require(...)`, `const { default: c } = require(...)`).
 * Comments are stripped first (see stripJsComments).
 * Still NOT resolved: re-exports (`export { verify } from 'node:crypto'`), a binding re-assigned or
 * passed through another variable, dynamic `import()` results not bound by `const`/`let`/`var`,
 * shadowing by a local function of the same name, and `import x = require()` (TypeScript).
 */
export function cryptoBindingsOf(rawSource) {
  const source = stripJsComments(rawSource);
  const names = new Map();
  const namespaces = new Set();
  const take = (clause) => {
    for (const part of clause.split(/,(?![^{]*\})/)) {
      const piece = part.trim();
      if (!piece) continue;
      const ns = piece.match(/^\*\s*as\s+([\w$]+)$/);
      if (ns) namespaces.add(ns[1]);
      else if (/^[\w$]+$/.test(piece)) namespaces.add(piece);
      else if (piece.startsWith('{'))
        for (const spec of piece.slice(1, piece.lastIndexOf('}')).split(',')) {
          const m = spec.trim().match(/^(?!type\s)([\w$]+)(?:\s*(?:as|:)\s*([\w$]+))?$/);
          if (!m) continue;
          if (m[1] === 'default' && m[2]) namespaces.add(m[2]);
          else names.set(m[2] ?? m[1], m[1]);
        }
    }
  };
  for (const m of source.matchAll(CRYPTO_IMPORT)) take(m[1]);
  for (const m of source.matchAll(CRYPTO_REQUIRE)) take(m[1]);
  return { names, namespaces };
}

/** Rewrites a call through an imported alias to its canonical node:crypto spelling. */
function canonicalCryptoLine(line, bindings) {
  let out = line;
  for (const [local, exported] of bindings.names) {
    if (local === exported && exported !== 'sign' && exported !== 'verify') continue;
    const canonical =
      exported === 'sign' || exported === 'verify' ? `crypto.${exported}` : exported;
    out = out.replace(
      new RegExp(String.raw`(?<![\w$.])${local.replace(/\$/g, '\\$')}(?=\s*\()`, 'g'),
      canonical
    );
  }
  for (const ns of bindings.namespaces)
    if (ns !== 'crypto')
      out = out.replace(
        new RegExp(String.raw`(?<![\w$.])${ns.replace(/\$/g, '\\$')}\.`, 'g'),
        'crypto.'
      );
  return out;
}

/** Every distinct crypto operation on one line (`verify(null, b, createPublicKey(k), s)` is two). */
export function cryptoUsesOf(line, dart = false, bindings = null) {
  if (isCommentLine(line)) return [];
  const found = [];
  if (dart) {
    const code = stripTrailingComment(line);
    for (const [category, operation, re, algo] of DART_CRYPTO_PATTERNS) {
      const m = code.match(re);
      if (!m) continue;
      const algorithm = typeof algo === 'function' ? algo(m) : algo;
      found.push({ category, operation, algorithm: algorithm ?? null });
    }
    return found;
  }
  const code = bindings ? canonicalCryptoLine(line, bindings) : line;
  const algorithms = [...code.matchAll(ALGORITHM)].map((m) => m[1].toUpperCase());
  const algorithm = [...new Set(algorithms)].sort().join('+') || null;
  for (const [category, operation, re] of CRYPTO_PATTERNS)
    if (re.test(code)) found.push({ category, operation, algorithm });
  return found;
}

/** The first operation on a line, or null; kept for callers that want a single answer. */
export function cryptoUseOf(line, dart = false, bindings = null) {
  return cryptoUsesOf(line, dart, bindings)[0] ?? null;
}

/**
 * Weak shapes. A rule matches one source line (with a small window for context) and yields a
 * finding with file and line. Every finding needs a reviewed disposition below.
 */
const TOKENISH =
  /token|secret|nonce|otp|password|passcode|salt|key\b|apikey|api_key|session|csrf|verifier|challenge|invite|reset|code\b|idempoten|intent|message_?id/i;
export const FINDING_RULES = [
  {
    id: 'math-random-security-value',
    lang: 'js',
    test: (line, window) =>
      /\bMath\.random\s*\(/.test(line) &&
      !/\bkey=\{/.test(line) &&
      TOKENISH.test(window) &&
      !/jitter|backoff|delay|retry|sample|color|colour|shuffle|animation|placeholder|skeleton|demo|mock/i.test(
        window
      ),
    why: 'Math.random is not a CSPRNG; a token, nonce, code or key needs crypto.randomBytes / getRandomValues',
  },
  {
    id: 'non-constant-time-compare',
    lang: 'js',
    // A MAC, signature, OTP, password or raw secret/token compared with === / !==. Comparing two
    // SHA-256 digests of a high-entropy value (request digests, token hashes) is not flagged: the
    // timing reveals a prefix of a hash, which does not help forge the preimage.
    test: (line) => {
      if (!/(?:===|!==)/.test(line) || /\.length\s*(?:===|!==)|typeof /.test(line)) return false;
      if (
        /(?:===|!==)\s*(?:undefined|null|''|""|0|-1|true|false|['"`])|['"`]\s*(?:===|!==)/.test(
          line
        )
      )
        return false;
      const [left, right] = line.split(/===|!==/);
      const lastSegment = (side, end) => {
        const m = end
          ? side.match(/([\w$]+)[\])\s]*$/)
          : side.match(/^[\s(!]*[\w$.]*?([\w$]+)\b(?![.(\w])/);
        return m ? m[1] : '';
      };
      const operands = [lastSegment(left ?? '', true), lastSegment(right ?? '', false)];
      const SECRETISH =
        /(?:signature|hmac|\bmac\b|Mac\b|_mac\b|\bsig\b|Sig\b|otp|passcode|password|secret|apiKey|api_key|verifyToken|webhookToken|bearer)(?![\w]*(?:Digest|Hash|_digest|_hash|Id|_id|Env|Name|Length|Version|Kind|Type|Status|Algorithm|Header))/i;
      return operands.some((o) => SECRETISH.test(o));
    },
    why: 'comparing a MAC, signature or token digest with === leaks timing; use timingSafeEqual on equal-length buffers',
  },
  {
    id: 'mac-output-compared-with-equals',
    lang: 'js',
    // A value computed by an HMAC/sign call compared with === / !== a few lines later, whatever
    // the variables are called.
    test: (line, window, before) =>
      /(?:===|!==)/.test(line) &&
      !/(?:===|!==)\s*(?:undefined|null|''|""|0|-1|true|false|['"`])|['"`]\s*(?:===|!==)|\.length\s*(?:===|!==)|typeof /.test(
        line
      ) &&
      /\bcreateHmac\s*\(|\bsubtle\.sign\s*\(|\bhmac\w*\s*\(/i.test(before) &&
      !/timingSafeEqual|constantTimeEqual|safeEqual|timingSafe/i.test(before + line),
    why: 'an HMAC or signature output compared with === leaks timing; use timingSafeEqual on equal-length buffers',
  },
  {
    id: 'weak-hash-or-cipher',
    test: (line) =>
      !isCommentLine(line) &&
      (/(?:createHash|createHmac|digest|subtle\.digest|createCipheriv|createDecipheriv)\s*\(\s*['"`](?:md5|md4|sha-?1|des|rc4|aes-\d+-ecb)['"`]/i.test(
        line
      ) ||
        /\b(?:md5|sha1)\.convert\s*\(|\bHmac\s*\(\s*(?:md5|sha1)\b|\bECBBlockCipher\s*\(|\bDESedeEngine\s*\(|\bRC4Engine\s*\(/.test(
          line
        )),
    why: 'MD5, SHA-1, DES, RC4 and ECB are not acceptable for integrity, signatures or confidentiality',
  },
  {
    id: 'tls-verification-disabled',
    test: (line) =>
      !isCommentLine(line) &&
      (/\brejectUnauthorized\s*:\s*false\b/.test(line) ||
        /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0/.test(line) ||
        /\bminVersion\s*:\s*['"]TLSv1(?:\.[01])?['"]/.test(line) ||
        /\bbadCertificateCallback\b[^;]*=>\s*true\b/.test(line)),
    why: 'TLS certificate verification off, or a protocol floor below TLS 1.2',
  },
  {
    id: 'hard-coded-key-material',
    test: (line) =>
      !isCommentLine(line) &&
      /\b\w*(?:secret|private_?key|signing_?key|api_?key|hmac_?key|encryption_?key|pepper)\w*\s*[:=]\s*['"`][A-Za-z0-9+/=_\-]{16,}['"`]/i.test(
        line
      ) &&
      !/[:=]\s*['"`][A-Z][A-Z0-9_]+['"`]/.test(line) &&
      !/process\.env|Deno\.env|import\.meta\.env|placeholder|example|redacted|xxxx|your[-_]|change[-_]?me|test[-_]|dummy|sk_test_|pk_test_|PUBLISHABLE/i.test(
        line
      ),
    why: 'a key, secret or pepper written as a source literal is not rotatable and leaks with the repository',
  },
  {
    id: 'dart-insecure-random-security-value',
    lang: 'dart',
    // dart:math Random() (not Random.secure()) feeding a token, key, nonce or id.
    test: (line, window) =>
      /\bRandom\s*\(\s*\d*\s*\)/.test(stripTrailingComment(line)) &&
      TOKENISH.test(window) &&
      !/jitter|backoff|delay|retry|sample|color|colour|shuffle|animation|placeholder|skeleton|demo|mock/i.test(
        window
      ),
    why: 'dart:math Random() is not a CSPRNG; a token, key, nonce or id needs Random.secure()',
  },
  {
    id: 'dart-non-constant-time-compare',
    lang: 'dart',
    // A MAC, signature, OTP or secret compared with == / != in Dart.
    test: (line, _window, before) => {
      const code = stripTrailingComment(line);
      if (!/[^=!<>]==[^=]|!=[^=]/.test(code) || /\.length\s*[!=]=|\bnull\b|\bis\b/.test(code))
        return false;
      if (/[!=]=\s*(?:''|""|['"]|0\b|-1\b|true\b|false\b)/.test(code)) return false;
      const SECRETISH =
        /(?:signature|hmac|\bmac\b|Mac\b|\bsig\b|Sig\b|otp|passcode|password|secret|apiKey|bearer)(?![\w]*(?:Digest|Hash|Id|Name|Length|Version|Kind|Type|Status|Algorithm|Header|Key\b))/i;
      const [left, right] = code.split(/[!=]=/);
      const last = (side) => (side.match(/([\w$]+)[\])\s]*$/) ?? [])[1] ?? '';
      const first = (side) => (side.match(/^[\s(!]*[\w$.]*?([\w$]+)\b(?![.(\w])/) ?? [])[1] ?? '';
      return (
        [last(left ?? ''), first(right ?? '')].some((o) => SECRETISH.test(o)) ||
        (/\bHmac\s*\(/.test(before) && !/constantTime|timingSafe|secureEquals/i.test(before + code))
      );
    },
    why: 'comparing a MAC, signature or secret with == leaks timing; compare in constant time',
  },
];

export function findingsOf(file, source) {
  const dart = file.endsWith('.dart');
  const lines = source.split('\n');
  const out = [];
  lines.forEach((line, i) => {
    if (isCommentLine(line)) return;
    const window = lines.slice(Math.max(0, i - 2), i + 3).join('\n');
    const before = lines.slice(Math.max(0, i - 8), i).join('\n');
    for (const rule of FINDING_RULES) {
      if (rule.lang && rule.lang !== (dart ? 'dart' : 'js')) continue;
      if (rule.test(line, window, before))
        out.push({ rule: rule.id, file, line: i + 1, code: line.trim().slice(0, 160) });
    }
  });
  return out;
}

/** Finding key: stable across line drift (rule + file + code text). */
export const findingKey = (f) => `${f.rule} ${f.file} ${f.code}`;

/**
 * Reviewed dispositions for crypto findings, keyed by findingKey. `accepted` needs a reason that
 * says why the shape is not a weakness there; `open` is tracked debt with the owner who closes it.
 * A finding without an entry fails INV-SEC-230.
 */
const review = (rule, file, code, disposition, reason) => [
  findingKey({ rule, file, code }),
  { disposition, reason },
];
const RANDOM_UUID_FALLBACK =
  'fallback only when crypto.randomUUID is missing (pre-2022 browsers); the value is an idempotency/intent key that the backend binds to actor and scope, not a credential, so predictability grants nothing';
export const CRYPTO_FINDING_REVIEW = Object.fromEntries([
  review(
    'weak-hash-or-cipher',
    'backend/src/common/graph-surface-contracts-policy-helper.ts',
    "return createHash('sha1')",
    'accepted',
    'computes a Git blob object id, whose format is defined as SHA-1; used to match repository blobs, never as an integrity or signature control'
  ),
  review(
    'weak-hash-or-cipher',
    'backend/src/finance/bulk-invoice-idempotency.helper.ts',
    "const bytes = createHash('sha1')",
    'accepted',
    'RFC 4122 name-based UUID version 5, which the RFC defines over SHA-1; a deterministic idempotency id, not a security digest'
  ),
  review(
    'weak-hash-or-cipher',
    'backend/src/finance/payment-edit-disposition.helper.ts',
    "const bytes = createHash('sha1')",
    'accepted',
    'RFC 4122 name-based UUID version 5 (SHA-1 by definition) for a deterministic legacy-status correction id, not a security digest'
  ),
  review(
    'hard-coded-key-material',
    'backend/src/integrations/lms-video-webhook.helper.ts',
    "const TIMING_PAD_SECRET = 'lms-video-webhook-timing-pad';",
    'accepted',
    'not key material: a public pad so the no-secret branch still spends one HMAC computation and the response time does not reveal whether a sandbox secret exists; nothing is authenticated with it'
  ),
  review(
    'math-random-security-value',
    'apps/portal/src/pages/activities/activitiesApi.ts',
    'return `intent-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;',
    'accepted',
    RANDOM_UUID_FALLBACK
  ),
  review(
    'math-random-security-value',
    'apps/portal/src/pages/admissions/components/useAdmissionsIntent.ts',
    'return `intent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;',
    'accepted',
    RANDOM_UUID_FALLBACK
  ),
  review(
    'non-constant-time-compare',
    'backend/src/audit/audit-platform-chain.helper.ts',
    'parsed.signature !== local.signature ||',
    'accepted',
    'compares the stored checkpoint signature with the mirrored copy of the same server-held record while verifying the chain; both operands are server-side data, no caller supplies either, and no per-attempt response timing is exposed'
  ),
  review(
    'hard-coded-key-material',
    'backend/src/audit/audit-search-fixture.helper.ts',
    "changes: { secret: 'PAYLOAD-SENSITIVE' },",
    'accepted',
    'a sentinel string in a test-fixture helper used to prove redaction; not key material and never authenticates anything'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/audit/audit-verify-custody.helper.ts',
    'parsed.signature !== local.signature',
    'accepted',
    'compares the stored checkpoint signature with the mirrored copy of the same server-held record while verifying the chain; both operands are server-side data, no caller supplies either, and no per-attempt response timing is exposed'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/common/client-contract-symmetry.helper.ts',
    'if (oldSig === newSig) return true;',
    'accepted',
    'the signature here is an API type signature string compared while diffing contracts at build time, not a cryptographic signature or MAC'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/common/client-contract-symmetry.helper.ts',
    'if (base(oldSig) !== base(newSig)) return false;',
    'accepted',
    'the signature here is an API type signature string compared while diffing contracts at build time, not a cryptographic signature or MAC'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/finance/finance-gateway-settings.util.ts',
    'publishableMode === secretMode &&',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/finance/platform-stripe-configuration.helper.ts',
    'if (!secretMode || !publishableMode || secretMode !== publishableMode) {',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'backend/src/finance/subscription-mpesa-provider.helper.ts',
    'return querySecret === webhookSecret ? url.toString() : null;',
    'accepted',
    'validates an operator-configured callback URL against the configured webhook secret at configuration time; both operands are server-held configuration and no caller-supplied value is compared, so there is no timing oracle'
  ),
  review(
    'non-constant-time-compare',
    'supabase/functions/get-platform-stripe-settings/settings-contract.ts',
    'if (!secretMode || !publishableMode || secretMode !== publishableMode) {',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'supabase/functions/initiate-mpesa-payment/callback-url.ts',
    'if (!presentedSecret?.trim() || presentedSecret !== normalizeWebhookSecret(webhookSecret)) {',
    'accepted',
    'validates an operator-configured callback URL against the configured webhook secret at configuration time; both operands are server-held configuration and no caller-supplied value is compared, so there is no timing oracle'
  ),
  review(
    'non-constant-time-compare',
    'supabase/functions/stripe-webhook/tenant-signing-secret.ts',
    'stripeModeFromPlatformSecret(options.platformSecretKey) !==',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'supabase/functions/stripe-webhook/tenant-signing-secret.ts',
    'if (stripeModeFromPlatformSecret(secret) !== options.expectedLivemode) {',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'supabase/functions/verify-email-otp/integrity.ts',
    'classifyOtpConsumption(await operations.consumeOtp(otpRecord)) ===',
    'accepted',
    'compares an enumerated label (a Stripe key mode, a consumption outcome or an enum value), not a secret; the identifier merely contains the word secret or signature'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/components/auth/ChangePasswordPrompt.tsx',
    'if (newPassword !== confirmPassword) {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/components/auth/signup/types.ts',
    '.refine((data) => data.password === data.confirmPassword, {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/components/onboarding/steps/user/identity-password-schema.ts',
    '}).refine((data) => data.password === data.confirmPassword, {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/components/settings/PasswordSettings.tsx',
    'if (passwordSettings.newPassword !== passwordSettings.confirmPassword) {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/components/web-session/LinkCompletionForm.tsx',
    'if (password !== confirm) {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/hooks/usePaymentGatewaySettings.ts',
    '(left.consumer_secret ?? "") === (right.consumer_secret ?? "") &&',
    'accepted',
    "form dirty-state comparison of two copies of the user's own settings inside the browser; no secret is compared against a server value"
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/hooks/usePaymentGatewaySettings.ts',
    '(left.secret_key ?? "") === (right.secret_key ?? "") &&',
    'accepted',
    "form dirty-state comparison of two copies of the user's own settings inside the browser; no secret is compared against a server value"
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/hooks/usePaymentGatewaySettings.ts',
    '(left.webhook_secret ?? "") === (right.webhook_secret ?? "") &&',
    'accepted',
    "form dirty-state comparison of two copies of the user's own settings inside the browser; no secret is compared against a server value"
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/pages/ResetPassword.tsx',
    'if (newPassword !== confirmPassword) {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/pages/ResetPassword.tsx',
    '{confirmPassword && newPassword !== confirmPassword && (',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/pages/acceptInvitationHelpers.ts',
    'if (requireConfirmation && password !== confirmPassword) {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/pages/acceptInvitationSchema.ts',
    '}).refine((data) => data.password === data.confirmPassword, {',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'non-constant-time-compare',
    'apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx',
    'if (password !== confirmPassword) errors.confirmPassword = "Passwords don\'t match";',
    'accepted',
    'compares the two password fields the user typed in one browser form (new versus confirm) before submit; no stored secret is compared and the server never relies on this check'
  ),
  review(
    'dart-non-constant-time-compare',
    'apps/flutter/lib/core/auth/auth_hydration.dart',
    'state.status == AuthStatus.passwordChangeRequired ||',
    'accepted',
    'compares an enum value or route name with ==, not a secret, MAC or signature; the identifier merely contains the word password or secret'
  ),
  review(
    'dart-non-constant-time-compare',
    'apps/flutter/lib/core/router/auth_compliance_routes.dart',
    'if (location == passwordChangeRequiredRoute || location == mfaRequiredRoute) {',
    'accepted',
    'compares an enum value or route name with ==, not a secret, MAC or signature; the identifier merely contains the word password or secret'
  ),
  review(
    'dart-non-constant-time-compare',
    'apps/flutter/lib/features/sync_conflicts/screens/sync_conflict_screen.dart',
    'outcome != SyncConflictResolveOutcome.notPermitted) {',
    'accepted',
    'compares an enum value or route name with ==, not a secret, MAC or signature; the identifier merely contains the word password or secret'
  ),
]);

/** One source file: its crypto-use row (null when it has none) and its weak-shape findings. */
export function scanCryptoSource(file, source) {
  const lines = source.split('\n');
  const dart = file.endsWith('.dart');
  const uses = new Map();
  const bindings = dart ? null : cryptoBindingsOf(source);
  // A weak shape is a finding even in a file with no recognised crypto operation (a bare
  // `signature === expected`), so findings are collected before the no-uses early exit.
  const findings = findingsOf(file, source);
  lines.forEach((line, i) => {
    for (const use of cryptoUsesOf(line, dart, bindings)) {
      const key = `${use.category} ${use.operation} ${use.algorithm ?? ''}`;
      const prev = uses.get(key) ?? { ...use, count: 0, lines: [] };
      prev.count += 1;
      prev.lines.push(i + 1);
      uses.set(key, prev);
    }
  });
  if (uses.size === 0) return { row: null, findings };
  const row = {
    file,
    surface: surfaceOf(file),
    uses: [...uses.values()].sort((a, b) =>
      `${a.category}${a.operation}${a.algorithm}`.localeCompare(
        `${b.category}${b.operation}${b.algorithm}`
      )
    ),
    key_sources: envKeysOf(source).filter((k) => KEY_SOURCE_KEY.test(k)),
  };
  return { row, findings };
}

export function scanCrypto() {
  const rows = [];
  const findings = [];
  for (const file of [
    ...filesUnder(CENSUS_ROOTS, 'census'),
    ...filesUnder(WEB_ROOTS, 'web'),
    ...filesUnder(FLUTTER_ROOTS, 'dart'),
  ]) {
    const scanned = scanCryptoSource(file, readFileSync(join(REPO_ROOT, file), 'utf8'));
    if (scanned.row) rows.push(scanned.row);
    findings.push(...scanned.findings);
  }
  const reviewed = findings.map((f) => {
    const review = CRYPTO_FINDING_REVIEW[findingKey(f)];
    return {
      ...f,
      disposition: review?.disposition ?? 'UNREVIEWED',
      review: review?.reason ?? null,
    };
  });
  return { rows, findings: reviewed };
}

// ---------------------------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------------------------

export const EGRESS_PATH = 'docs/security/inventories/egress-inventory.json';
export const CRYPTO_PATH = 'docs/security/inventories/crypto-inventory.json';

export function buildInventories() {
  const egress = scanEgress();
  const crypto = scanCrypto();
  const header = (what) => ({
    schema: 'brightpath-security-inventory/v1',
    clause: 'INV-SEC-230',
    inventory: what,
    generated_by: 'node scripts/security-inventories.mjs --write',
    scope: what === 'egress' ? [...CENSUS_ROOTS, ...WEB_ROOTS, ...FLUTTER_ROOTS] : CRYPTO_ROOTS,
    not_scanned: NOT_SCANNED,
    note:
      what === 'egress'
        ? 'Line numbers are as of generation and are not compared; per-file site counts are compared, as in the INV-SEC-098 census.'
        : 'Line numbers and per-kind counts are as of generation and are not compared; an entry is one file x category x operation x algorithm kind, and each weak-shape finding is its own entry.',
  });
  const egressDoc = {
    ...header('egress'),
    totals: {
      files: egress.rows.length,
      sites: egress.rows.reduce((n, r) => n + r.sites.reduce((m, s) => m + s.count, 0), 0),
      unlisted_files: egress.rows.filter((r) => !r.allowlisted).length,
      guarded_consumers: egress.guarded_consumers.length,
    },
    files: egress.rows,
    guarded_consumers: egress.guarded_consumers,
  };
  const byCategory = {};
  for (const row of crypto.rows)
    for (const u of row.uses) byCategory[u.category] = (byCategory[u.category] ?? 0) + u.count;
  const cryptoDoc = {
    ...header('cryptography'),
    totals: {
      files: crypto.rows.length,
      uses_by_category: Object.fromEntries(Object.entries(byCategory).sort()),
      findings: crypto.findings.length,
      unreviewed_findings: crypto.findings.filter((f) => f.disposition === 'UNREVIEWED').length,
    },
    findings: crypto.findings,
    files: crypto.rows,
  };
  return { egress: egressDoc, crypto: cryptoDoc };
}

export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

/**
 * The comparable form of an inventory. Line numbers are dropped everywhere, so a shift in lines
 * alone never fails the gate. In the crypto inventory the per-kind use count is dropped too: an
 * entry is one (file, category, operation, algorithm) kind, so another call of a kind the file
 * already lists is covered, while a new file, category, operation or algorithm is not. Egress keeps
 * its site counts, as the INV-SEC-098 census does, and every weak-shape finding is its own entry.
 */
export function withoutLines(doc) {
  const crypto = doc?.inventory === 'cryptography';
  return JSON.parse(
    JSON.stringify(doc ?? null, (key, value) => {
      if (key === 'lines' || key === 'line') return undefined;
      if (crypto && (key === 'count' || key === 'uses_by_category')) return undefined;
      return value;
    })
  );
}
