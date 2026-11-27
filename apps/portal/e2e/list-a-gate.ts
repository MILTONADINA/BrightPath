import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authRequirements } from './auth.fixture';
import { parseSeedCredentials, type AuthPrincipal } from './auth-principals';
import { FIXTURES_FILE_LABEL, resolveListAFixtures, type ListAFixtureKey } from './list-a-fixtures';

/**
 * Opt-in gate for the FIRST_SCHOOL_PORTAL_V1 list A journeys (list-a-*.spec.ts).
 *
 * These journeys WRITE school data (they publish an attendance policy, commit a
 * register, onboard and withdraw synthetic learners, publish and withdraw
 * grades). They are meant for the local staging stack only, so they are
 * declared only when ALL of these hold:
 *   - E2E_LIST_A_JOURNEYS=true (an explicit operator opt-in),
 *   - the portal under test is on a loopback host (APP_URL unset, localhost,
 *     127.0.0.1, [::1], or a name under the RFC 6761 `.localhost` loopback
 *     domain such as the staging origin bp-staging.localhost), and
 *   - every principal and seeded value the journey needs is supplied.
 * Otherwise no test is declared and one NOT VERIFIED line names what is
 * missing, so an absent journey is never reported as a passing one.
 */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The seeded non-secret values (list-a-fixtures.ts), read when a journey file
 * loads, as auth.fixture.ts reads the accounts file; BP_E2E_FIXTURES names
 * another path. A missing file only leaves those values unset. Never a credential.
 */
const FIXTURES_PATH =
  process.env.BP_E2E_FIXTURES ||
  resolve(dirname(fileURLToPath(import.meta.url)), '../../../deploy/selfhost/e2e-fixtures.local.env');
const FIXTURES = resolveListAFixtures(
  process.env,
  existsSync(FIXTURES_PATH) ? parseSeedCredentials(readFileSync(FIXTURES_PATH, 'utf8')) : {}
);

/** One seeded value: the process environment wins, then the local fixtures file; '' when neither has it. */
export function listAFixture(key: ListAFixtureKey): string {
  return FIXTURES[key];
}

/** RFC 6761 section 6.3: every name under `.localhost` resolves to loopback. */
const LOOPBACK_DOMAIN_SUFFIX = '.localhost';

export function appHostIsLoopback(appUrl: string | undefined): boolean {
  if (!appUrl) return true;
  try {
    const { hostname } = new URL(appUrl);
    if (LOOPBACK.has(hostname)) return true;
    return hostname.length > LOOPBACK_DOMAIN_SUFFIX.length && hostname.endsWith(LOOPBACK_DOMAIN_SUFFIX);
  } catch {
    return false;
  }
}

/** Names of the unmet prerequisites; empty when the journey may be declared. */
export function listAMissing(
  principals: readonly AuthPrincipal[],
  seeded: Record<string, string | undefined> = {}
): string[] {
  const missing: string[] = [];
  if (process.env.E2E_LIST_A_JOURNEYS !== 'true') missing.push('E2E_LIST_A_JOURNEYS=true');
  if (!appHostIsLoopback(process.env.APP_URL))
    missing.push('a loopback APP_URL (local staging only)');
  for (const principal of principals) {
    if (!authRequirements[principal].available) missing.push(`${principal} credentials`);
  }
  for (const [name, value] of Object.entries(seeded)) {
    if (!value) missing.push(name);
  }
  return missing;
}

/** Declares the journey only when its prerequisites are met; otherwise reports NOT VERIFIED. */
export function declareListAJourney(
  title: string,
  principals: readonly AuthPrincipal[],
  seeded: Record<string, string | undefined>,
  declare: () => void
): void {
  const missing = listAMissing(principals, seeded);
  if (missing.length === 0) {
    declare();
    return;
  }
  const seededMissing = Object.keys(seeded).some((name) => missing.includes(name));
  console.warn(
    `NOT VERIFIED: list A journey "${title}" was not declared; missing: ${missing.join(', ')}` +
      (seededMissing ? ` (seeded values: the environment or ${FIXTURES_FILE_LABEL}).` : '.')
  );
}
