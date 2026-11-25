/**
 * BPB-FULL-PLATFORM-COVERAGE FR-004 / SC-004 - applies the availability-claim
 * scanner (`full-platform-coverage-claims.helper.ts`) to the real artifacts
 * FR-004 names: OpenAPI descriptions, endpoint responses, documents and portal
 * UI strings.
 *
 * The scan itself is pure and deterministic: the enabled terms come ONLY from
 * the server-derived active release profile (`active-release-profile.ts`); no
 * caller supplies a term list or a profile id (ADR-007 section 6). While no
 * profile is signed the enabled set is empty, so every availability claim for
 * a census term is a finding (deny by default).
 *
 * The loaders read a bounded, explicit list of repository files read-only.
 * They are for acceptance checks; the runtime service uses only
 * `scanCoverageResponseClaims`, which does no I/O.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ActiveReleaseProfile,
  admittedLevelsOf,
} from './active-release-profile';
import type { InstitutionSchoolLevel } from './full-platform-coverage-census.catalogue';
import {
  AvailabilityClaimFinding,
  ClaimSource,
  collectOpenApiDescriptions,
  findUnsupportedAvailabilityClaims,
} from './full-platform-coverage-claims.helper';

/**
 * Roots as seen from `backend/src/common`. The canonical backend verification
 * mounts ONLY `backend/` (at `/app`), so the OpenAPI document is resolved from
 * the backend root, while docs and portal strings need the full checkout; a
 * missing file makes a loader throw (a vacuous empty scan is never a pass).
 */
export const CLAIM_SCAN_BACKEND_ROOT = resolve(__dirname, '..', '..');
export const CLAIM_SCAN_DEFAULT_REPO_ROOT = resolve(
  CLAIM_SCAN_BACKEND_ROOT,
  '..',
);

/** Source label of the OpenAPI document; read as `openapi.json` under the backend root. */
export const CLAIM_SCAN_OPENAPI_PATH = 'backend/openapi.json';
const OPENAPI_FILE_IN_BACKEND = 'openapi.json';

/**
 * Markdown this feature owns: the feature spec itself and the release-claim
 * wording guide its Documentation section names. Explicit, never globbed.
 */
export const CLAIM_SCAN_DOC_PATHS: readonly string[] = Object.freeze([
  'features/feature-61-full-platform-coverage.md',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
]);

/**
 * The portal's user-facing strings live in i18next JSON namespaces
 * (`apps/portal/src/i18n/config.ts`): 7 languages x 5 namespaces.
 */
export const CLAIM_SCAN_PORTAL_LANGUAGES: readonly string[] = Object.freeze([
  'en',
  'fr',
  'sw',
  'ar',
  'ha',
  'yo',
  'am',
]);
export const CLAIM_SCAN_PORTAL_NAMESPACES: readonly string[] = Object.freeze([
  'common',
  'onboarding',
  'payments',
  'errors',
  'pages',
]);

export function portalStringPaths(): readonly string[] {
  const paths: string[] = [];
  for (const lang of CLAIM_SCAN_PORTAL_LANGUAGES) {
    for (const ns of CLAIM_SCAN_PORTAL_NAMESPACES) {
      paths.push(`apps/portal/src/i18n/languages/${lang}/${ns}.json`);
    }
  }
  return paths;
}

/** Caps the leaf walk so a hostile or cyclic-looking value stays bounded. */
const MAX_LEAF_DEPTH = 32;
const MAX_LEAVES = 200_000;

const LEVEL_TERM: Readonly<Record<InstitutionSchoolLevel, string>> =
  Object.freeze({
    PRE_PRIMARY: 'pre-primary',
    PRIMARY: 'primary',
    JUNIOR_SECONDARY: 'junior secondary',
    SECONDARY: 'secondary',
  });

/**
 * The exact census terms the active profile enables. Only a signed profile
 * admits a level; the profile shape carries no country rows, so no country is
 * ever enabled here (fail closed until a signed profile names one).
 */
export function enabledClaimTermsOf(
  profile: ActiveReleaseProfile,
): readonly string[] {
  return [...admittedLevelsOf(profile)]
    .map((level) => LEVEL_TERM[level])
    .sort();
}

/** FR-004: every unsupported availability claim in `sources` under `profile`. */
export function scanAvailabilityClaims(
  profile: ActiveReleaseProfile,
  sources: readonly ClaimSource[],
): AvailabilityClaimFinding[] {
  return findUnsupportedAvailabilityClaims(
    sources,
    enabledClaimTermsOf(profile),
  );
}

/** Every string leaf of a JSON-shaped value, addressed by its path. */
export function collectStringLeaves(value: unknown, path = '$'): ClaimSource[] {
  const out: ClaimSource[] = [];
  const walk = (v: unknown, p: string, depth: number): void => {
    if (out.length >= MAX_LEAVES || depth > MAX_LEAF_DEPTH) return;
    if (typeof v === 'string') {
      out.push({ source: p, text: v });
    } else if (Array.isArray(v)) {
      v.forEach((item, i) => walk(item, `${p}[${i}]`, depth + 1));
    } else if (v !== null && typeof v === 'object') {
      for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
        walk(item, `${p}.${k}`, depth + 1);
      }
    }
  };
  walk(value, path, 0);
  return out;
}

function readRepoFile(root: string, relPath: string): string {
  return readFileSync(join(root, relPath), { encoding: 'utf8', flag: 'r' });
}

/** (a) Every `description`/`summary` of `backend/openapi.json`. */
export function loadOpenApiClaimSources(
  backendRoot: string = CLAIM_SCAN_BACKEND_ROOT,
): ClaimSource[] {
  const doc: unknown = JSON.parse(
    readRepoFile(backendRoot, OPENAPI_FILE_IN_BACKEND),
  );
  return collectOpenApiDescriptions(doc, CLAIM_SCAN_OPENAPI_PATH);
}

/** (b) The Markdown documents this feature owns, one source per file. */
export function loadDocClaimSources(
  repoRoot: string = CLAIM_SCAN_DEFAULT_REPO_ROOT,
): ClaimSource[] {
  return CLAIM_SCAN_DOC_PATHS.map((p) => ({
    source: p,
    text: readRepoFile(repoRoot, p),
  }));
}

/** (c) Every string of the portal i18n namespaces, addressed `file#key.path`. */
export function loadPortalStringClaimSources(
  repoRoot: string = CLAIM_SCAN_DEFAULT_REPO_ROOT,
): ClaimSource[] {
  const out: ClaimSource[] = [];
  for (const p of portalStringPaths()) {
    const parsed: unknown = JSON.parse(readRepoFile(repoRoot, p));
    out.push(...collectStringLeaves(parsed, `${p}#`));
  }
  return out;
}

/**
 * FR-004 for endpoint responses: scans the serialized census or family
 * response (any DTO-shaped value) before it leaves the server.
 */
export function scanCoverageResponseClaims(
  profile: ActiveReleaseProfile,
  response: unknown,
): AvailabilityClaimFinding[] {
  const serialized: unknown = JSON.parse(JSON.stringify(response ?? null));
  return scanAvailabilityClaims(profile, collectStringLeaves(serialized));
}
