import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSeedCredentials } from './auth-principals';
import { listAMissing } from './list-a-gate';

/**
 * Gate and seeded values for the school operations journeys, part B (conduct,
 * library, transport, assets and stock, ICT; full-school-ops-b.spec.ts).
 *
 * Same opt-in contract as the list A journeys (list-a-gate.ts): they WRITE school data, so
 * they are declared only with E2E_LIST_A_JOURNEYS=true, a loopback APP_URL, the
 * seeded administrator's credentials and every seeded value they name. Otherwise one
 * NOT VERIFIED line names what is missing; an absent journey is never a passing one.
 *
 * The seeded values are NON-SECRET names and ids. A process environment value wins,
 * then the gitignored deploy/selfhost/e2e-fixtures.local.env, which seed/e2e-principals.mjs writes from
 * seed/e2e-principals-p7.mjs (P7_OPS_B_FIXTURE_KEYS, kinds 40-44 of e2e-principals-p7.sql). The export names a
 * value only while its row still fits the journey, so a consumed row is reported missing instead of guessed.
 * A file value describes the seeded administrator's school, which is always the school
 * of the principal these journeys sign in as (`seededAdmin`: SYNTH_ADMIN_* from the local
 * accounts file, never E2E_ADMIN_*), so the file applies whatever E2E_ADMIN_* names.
 */
export const OPS_B_FIXTURE_KEYS = [
  // Conduct: a case with an active protective measure and a granted-or-locked allegation read.
  'E2E_CONDUCT_INCIDENT_ID',
  'E2E_CONDUCT_ALLEGATION_ID',
  // Conduct: a hearing of that case that is not final and has no receipts, fresh for every run.
  'E2E_CONDUCT_HEARING_ID',
  // Library: an available copy (fresh for every run) and a borrower reference of the same school.
  'E2E_LIBRARY_COPY_IDENTIFIER',
  'E2E_LIBRARY_BORROWER_ID',
  'E2E_LIBRARY_TITLE',
  // Transport: a route whose draft has stops; one trip with a free seat; two learners.
  'E2E_TRANSPORT_DRAFT_ROUTE_NAME',
  'E2E_TRANSPORT_TRIP_PURPOSE',
  'E2E_TRANSPORT_LEARNER_ADMISSION',
  'E2E_TRANSPORT_NOCONSENT_ADMISSION',
  // Assets and stock: an available asset, a staff recipient, a stock item and a count that differs from its ledger.
  'E2E_ASSET_NAME',
  'E2E_ASSET_RECIPIENT_NAME',
  'E2E_STOCK_ITEM_ID',
  'E2E_STOCK_COUNTED_QUANTITY',
] as const;

export type OpsBFixtureKey = (typeof OPS_B_FIXTURE_KEYS)[number];

type Values = Record<string, string | undefined>;

export function resolveOpsBFixtures(environment: Values, seeded: Values = {}): Record<OpsBFixtureKey, string> {
  const resolved = {} as Record<OpsBFixtureKey, string>;
  for (const key of OPS_B_FIXTURE_KEYS) resolved[key] = environment[key] || (seeded[key] ?? '');
  return resolved;
}

const FIXTURES_PATH =
  process.env.BP_E2E_FIXTURES ||
  resolve(dirname(fileURLToPath(import.meta.url)), '../../../deploy/selfhost/e2e-fixtures.local.env');

const FIXTURES = resolveOpsBFixtures(
  process.env,
  existsSync(FIXTURES_PATH) ? parseSeedCredentials(readFileSync(FIXTURES_PATH, 'utf8')) : {}
);

/** One seeded value: the process environment wins, then the local fixtures file; '' when neither has it. */
export function opsBFixture(key: OpsBFixtureKey): string {
  return FIXTURES[key];
}

/** Declares the journey only when its prerequisites are met; otherwise reports NOT VERIFIED. */
export function declareOpsBJourney(
  title: string,
  seeded: Record<string, string | undefined>,
  declare: () => void
): void {
  const missing = listAMissing(['seededAdmin'], seeded);
  if (missing.length === 0) {
    declare();
    return;
  }
  console.warn(
    `NOT VERIFIED: school operations journey "${title}" was not declared; missing: ${missing.join(', ')}.`
  );
}

/** The calendar day today on this machine as YYYY-MM-DD (the journeys run against loopback staging). */
export function isoDay(offsetDays = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}
