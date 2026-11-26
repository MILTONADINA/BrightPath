import type { Page } from '@playwright/test';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';

/**
 * Helpers for full-tertiary-tvet.spec.ts (P7 #48): tertiary and TVET browser journeys.
 *
 * Seeded values these journeys need and that deploy/selfhost/seed/synthetic-seed.sql does NOT write today
 * (it writes one school tenant with tenants.type = 'standalone', and no programme, offering, application,
 * registration, exam period, competency unit or placement rows). They are read from the process environment
 * only; a journey whose value is unset is not declared and one NOT VERIFIED line names the gap
 * (list-a-gate.ts declareListAJourney). Never a credential.
 */
export const TERTIARY_SEED_KEYS = {
  /** Set to 'true' only on a stack whose tenant is a tertiary or TVET institution with a published programme. */
  tenant: 'E2E_TERTIARY_TENANT',
  /** A learner identifier enrolled on that programme (non-secret seed id). */
  learner: 'E2E_TERTIARY_LEARNER_ID',
  /** A TVET programme identifier with at least one published competency unit version. */
  tvetProgramme: 'E2E_TVET_PROGRAMME_ID',
} as const;

export type TertiarySeedKey = (typeof TERTIARY_SEED_KEYS)[keyof typeof TERTIARY_SEED_KEYS];

/** The seeded value for `key`: process environment only; '' when unset. */
export function tertiarySeed(key: TertiarySeedKey, env: Record<string, string | undefined> = process.env): string {
  return env[key] ?? '';
}

/** The seeded-value map handed to declareListAJourney: unset keys become the missing prerequisites. */
export function tertiarySeedRequirements(
  keys: readonly TertiarySeedKey[],
  env: Record<string, string | undefined> = process.env,
): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, tertiarySeed(key, env)]));
}

/** Every route the journeys open (src/routes/support.routes.tsx, the tertiary pages routes files, shared.routes.tsx). */
export const TERTIARY_ROUTES = {
  admissions: '/tertiary/admissions',
  registration: '/tertiary/registration',
  timetable: '/scheduling/timetable',
  exams: '/tertiary/exams',
  examTimetable: '/tertiary/exams/timetable',
  gpa: '/tertiary/gpa',
  progression: '/tertiary/progression',
  graduation: '/tertiary/graduation',
  competencySummary: '/tvet/competency-summary',
  competencyAwards: '/tvet/competency-awards',
} as const;

/** Opens one tertiary or TVET screen as the signed-in principal and asserts the product view (not a redirect). */
export async function openTertiaryScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The reason every journey here is NOT_PROVEN on the local synthetic seed. */
export const TERTIARY_BLOCKER =
  'the synthetic seed is a single school tenant (tenants.type = standalone) with no tertiary or TVET rows, ' +
  'and features 84-92 are full-scope proposals outside the FIRST_SCHOOL_PORTAL_V1 pilot subset';
