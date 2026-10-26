/**
 * Repository scan for live-system identifiers in test and tooling configuration
 * (INV-SEC-045). It finds them; the reviewed register below says which are
 * allowed to exist. Keep this file free of enum, namespace and
 * parameter-property syntax: it is loaded through Node's type-stripping.
 *
 * Two scopes, because the two kinds of identifier differ in how often they are
 * legitimate:
 *
 *  - STRONG identifiers (project reference, publishable key, a JWT issued by the
 *    live project) are searched across every tracked text file except
 *    documentation and audit evidence. They name the live database and auth
 *    service, which no test or tool may reach by default.
 *  - APPLICATION hosts (the live portal, API and marketing hosts) are legitimate
 *    in deployment and CORS configuration, so they are searched only where a
 *    suite, request collection or operator tool is configured: the E2E tree,
 *    load tests, API client collections, scripts (root and backend operator
 *    scripts), workflows and the tracked developer environment.
 *
 * Application SOURCE is deliberately outside the host scope (backend/src, the
 * portal, the Flutter app): a deployed host there is configuration the product
 * ships, not a tool default. The Flutter app's API and portal base-URL defaults
 * are therefore not seen by this scan; INV-SEC-045 records them under Limits.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PRODUCTION_APPLICATION_HOSTS,
  PRODUCTION_PUBLISHABLE_KEY_SHA256,
  PRODUCTION_SUPABASE_REFS,
  isProductionJwt,
} from '../scripts/production-targets.mjs';

export type IdentifierKind = 'project-ref' | 'publishable-key' | 'jwt-ref' | 'application-host';
export type Classification = 'intentional' | 'debt';
export type RegisterEntry = Readonly<{
  path: string;
  kinds: ReadonlyArray<IdentifierKind>;
  classification: Classification;
  reason: string;
}>;

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const STRONG_KINDS: ReadonlyArray<IdentifierKind> = ['project-ref', 'publishable-key', 'jwt-ref'];

const EXCLUDED_PREFIXES = [
  'docs/', // documentation and audit evidence
  'scripts/masterpiece/', // loop-graph state and evidence
  '.claude/', // agent prompts
  '.graph/',
  '.loki/',
];
const EXCLUDED_PATTERNS = [
  /\.md$/i,
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|deno\.lock|pubspec\.lock|Podfile\.lock)$/,
  /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|otf|keystore|jks|bin|lock)$/i,
];
const HOST_SCOPE_PREFIXES = [
  '.env', // the tracked developer environment (exact path; .env.example etc. are excluded below)
  '.github/workflows/',
  '.lighthouserc.json',
  'apps/portal/e2e/',
  'apps/portal/playwright.config.ts',
  'backend/scripts/',
  'bruno/',
  'k6/',
  'load-tests/',
  'scripts/',
];
// Operator scripts that sit directly under backend/ (fix_user_roles.mjs and its
// siblings) are beside, not inside, the application source in backend/src, so
// they are matched by shape rather than by prefix.
const HOST_SCOPE_PATTERNS = [/^backend\/[^/]+\.(?:mjs|cjs|js|ts|sh|py)$/];
const MAX_SCANNED_BYTES = 2_000_000;

export function inStrongScope(path: string): boolean {
  if (EXCLUDED_PREFIXES.some((prefix) => path.startsWith(prefix))) return false;
  return !EXCLUDED_PATTERNS.some((pattern) => pattern.test(path));
}

export function inHostScope(path: string): boolean {
  if (!inStrongScope(path)) return false;
  return (
    HOST_SCOPE_PREFIXES.some((prefix) => (prefix === '.env' ? path === '.env' : path.startsWith(prefix))) ||
    HOST_SCOPE_PATTERNS.some((pattern) => pattern.test(path))
  );
}

/** Which live-system identifiers a text contains, restricted to the kinds that apply to its path. */
export function findIdentifiers(text: string, applicable: ReadonlyArray<IdentifierKind>): IdentifierKind[] {
  const lower = text.toLowerCase();
  const found = new Set<IdentifierKind>();
  if (PRODUCTION_SUPABASE_REFS.some((ref) => lower.includes(ref))) found.add('project-ref');
  if (PRODUCTION_APPLICATION_HOSTS.some((host) => lower.includes(host))) found.add('application-host');
  for (const match of text.matchAll(/sb_publishable_[A-Za-z0-9_]{16,}/g)) {
    const digest = createHash('sha256').update(match[0]).digest('hex');
    if (PRODUCTION_PUBLISHABLE_KEY_SHA256.includes(digest)) found.add('publishable-key');
  }
  for (const match of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) {
    if (isProductionJwt(match[0])) found.add('jwt-ref');
  }
  return [...found].filter((kind) => applicable.includes(kind)).sort();
}

export function applicableKinds(path: string): IdentifierKind[] {
  if (!inStrongScope(path)) return [];
  return inHostScope(path) ? [...STRONG_KINDS, 'application-host'] : [...STRONG_KINDS];
}

export type TreeScan = Readonly<{
  listedFiles: number;
  scannedFiles: number;
  hits: ReadonlyMap<string, IdentifierKind[]>;
}>;

export function scanTrackedTree(root: string = REPO_ROOT): TreeScan {
  // Tracked AND untracked-but-not-ignored: a new file is scanned before it is committed.
  const listing = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  const listed = [...new Set(listing.split('\0').filter(Boolean))];
  const hits = new Map<string, IdentifierKind[]>();
  let scanned = 0;
  for (const path of listed) {
    const kinds = applicableKinds(path);
    if (kinds.length === 0) continue;
    let text: string;
    try {
      const buffer = readFileSync(resolve(root, path));
      if (buffer.length > MAX_SCANNED_BYTES || buffer.includes(0)) continue;
      text = buffer.toString('utf8');
    } catch {
      continue;
    }
    scanned += 1;
    const found = findIdentifiers(text, kinds);
    if (found.length > 0) hits.set(path, found);
  }
  return { listedFiles: listed.length, scannedFiles: scanned, hits };
}

/**
 * The reviewed register. An entry is permission to NAME a live identifier in one
 * file for a stated reason; it is never permission to default a target to it.
 * `intentional` entries are permanent by design. `debt` entries are known bad
 * defaults awaiting a decision; the count may only fall (DEBT_CEILING).
 * Kinds are listed in the scan's own order (alphabetical).
 */
export const REGISTER: ReadonlyArray<RegisterEntry> = [
  {
    path: '.codex/agents/pentest-operator.toml',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason:
      'The operator instructions name the live project in their HARD REFUSALS list so the agent ' +
      'stops instead of probing it; the identifier is a refusal, never a target or a default.',
  },
  {
    path: '.env',
    kinds: ['application-host'],
    classification: 'debt',
    reason:
      'The tracked developer environment sets VITE_API_URL and FRONTEND_URL to the live hosts. ' +
      'Vite reads apps/portal/.env*, not this file, but any tool that loads the repo-root .env does.',
  },
  {
    path: '.github/workflows/android-build.yml',
    kinds: ['application-host', 'project-ref', 'publishable-key'],
    classification: 'debt',
    reason:
      'The debug-APK compile gate falls back to the live project and API when secrets are unset. ' +
      'A compile gate needs no live project; the fallback is what makes CI-built APKs reach it.',
  },
  {
    path: '.github/workflows/deploy-production.yml',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'The production deploy workflow aliases the live portal host; that is its purpose.',
  },
  {
    path: '.github/workflows/flutter-release.yml',
    kinds: ['application-host', 'project-ref'],
    classification: 'intentional',
    reason: 'Comments documenting which secret values a release build must be given explicitly.',
  },
  {
    path: '.github/workflows/ios-build.yml',
    kinds: ['application-host', 'project-ref', 'publishable-key'],
    classification: 'debt',
    reason:
      'The iOS compile gate falls back to the live project and API when secrets are unset. ' +
      'A compile gate needs no live project; the fallback is what makes CI-built apps reach it.',
  },
  {
    path: '.github/workflows/nuclei-scan.yml',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'An input description example; the target is explicit and allowlisted (INV-SEC-019).',
  },
  {
    path: '.github/workflows/post-deploy-smoke.yml',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Read-only smoke of the deployed portal; production is the purpose of a post-deploy check.',
  },
  {
    path: '.lighthouserc.json',
    kinds: ['application-host'],
    classification: 'intentional',
    reason:
      'Names the deployed public portal as a read-only measurement target. The pipeline collects ' +
      'locally (apps/portal/lighthouserc.collect.json) and uses this file only for assertions.',
  },
  {
    path: 'apps/flutter/lib/core/auth/supabase_build_config.dart',
    kinds: ['project-ref', 'publishable-key'],
    classification: 'debt',
    reason:
      'Native build defaults point at the live project, so `flutter run` and `flutter test` reach ' +
      'it unless --dart-define overrides. The native profile is disabled; decide a no-default ' +
      'policy with the Flutter lane.',
  },
  {
    path: 'apps/flutter/test/core/auth/secure_supabase_local_storage_test.dart',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason: 'A storage-key fixture string; the test performs no network access.',
  },
  {
    path: 'apps/flutter/test/main_test.dart',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason: 'Asserts the shape of a URL constant; the test performs no network access.',
  },
  {
    path: 'apps/portal/e2e/supabase-target.check.ts',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason: 'Independent oracle for the registry: refusal tests must not pass if the registry empties.',
  },
  {
    path: 'apps/portal/scripts/crawl-config.test.mjs',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason: 'Independent oracle: asserts the crawler refuses every live host.',
  },
  {
    path: 'apps/portal/scripts/production-targets.mjs',
    kinds: ['project-ref'],
    classification: 'intentional',
    reason: 'The registry of protected production identifiers itself.',
  },
  {
    path: 'scripts/check-openapi-freshness.mjs',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'A configuration value baked into the deterministic OpenAPI export; no network access.',
  },
  {
    path: 'scripts/check-portal-csp.mjs',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'A comment recording the production check this gate stands in for.',
  },
  {
    path: 'scripts/extract-cert-pin.sh',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Read-only TLS handshake against the live API; extracting its certificate pin is the purpose.',
  },
  {
    path: 'scripts/setup-monitoring.sh',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Registers uptime monitors for the live hosts; it writes to the monitoring provider only.',
  },
  {
    path: 'scripts/sprint2_test.py',
    kinds: ['application-host'],
    classification: 'debt',
    reason:
      'Hard-coded live API base and live tenant identifiers, and it issues POSTs. A historical ' +
      'sprint script; recommend deletion (owner decision).',
  },
  {
    path: 'scripts/sprint4_test.py',
    kinds: ['application-host'],
    classification: 'debt',
    reason:
      'Hard-coded live API base and live tenant identifiers, and it issues POSTs. A historical ' +
      'sprint script; recommend deletion (owner decision).',
  },
  {
    path: 'scripts/test-deploy-smoke-workflows.py',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Workflow-text fixtures for the smoke-check guard; no network access.',
  },
  {
    path: 'scripts/verify-deployment.sh',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Read-only deployment checks (headers, CORS, health) of a deployment URL it is given.',
  },
  {
    path: 'scripts/verify-vercel-deployment.mjs',
    kinds: ['application-host'],
    classification: 'intentional',
    reason: 'Read-only smoke of the deployed API; production is the purpose of a deployment check.',
  },
];

/** The number of `debt` entries. Lower it when debt is paid; raising it needs a reviewed reason. */
export const DEBT_CEILING = 6;
