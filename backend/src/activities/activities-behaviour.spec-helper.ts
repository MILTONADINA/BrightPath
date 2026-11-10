import type { ActivityFactsPort, LeafScope } from './activities-facts.port';

/** Shared fixtures for BP-ACTIVITY behaviour specs. Synthetic ids only. */

export const SCOPE: LeafScope = {
  tenantId: 'tenant-a',
  organizationId: 'org-a',
};
export const OTHER_LEAF: LeafScope = {
  tenantId: 'tenant-a',
  organizationId: 'org-sibling',
};
export const OTHER_TENANT: LeafScope = {
  tenantId: 'tenant-b',
  organizationId: 'org-b',
};

export const ACTOR = 'actor-coordinator-1';
export const ACTIVITY_ID = 'activity-chess-1';
export const LEARNER_ID = 'learner-1';
export const OTHER_LEARNER_ID = 'learner-2';
export const PERIOD_ID = 'term-1';
export const CONSENT_REF = 'consent-ref-1';
export const CUSTODY_REF = 'custody-ref-1';
export const CHECKED_AT = new Date('2026-11-10T08:00:00Z');

/** Idempotency values: *_INTENT names, plain literals (gitleaks-safe fixtures). */
export const ENROL_INTENT = 'intent-enrol-01';
export const WITHDRAW_INTENT = 'intent-withdraw-01';
export const SCHEDULE_INTENT = 'intent-schedule-01';
export const CHANGE_INTENT = 'intent-change-01';
export const RESULT_INTENT = 'intent-result-01';
export const CORRECT_INTENT = 'intent-correct-01';
export const RECOGNITION_INTENT = 'intent-recognition-01';
export const MEDIA_INTENT = 'intent-media-01';
export const GRANTED_AUDIENCE = 'guardians-of-participants';

/** One mock Prisma delegate per model the BP-ACTIVITY services touch. */
export function delegate() {
  return {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
  };
}

export function mockPrisma() {
  const prisma = {
    extra_curricular_activities: delegate(),
    activity_events: delegate(),
    activity_event_versions: delegate(),
    activity_participation_records: delegate(),
    activity_results: delegate(),
    activity_result_versions: delegate(),
    activity_recognitions: delegate(),
    activity_media_publications: delegate(),
    activity_session_attendance: delegate(),
    audit_logs: { create: jest.fn() },
    parental_consents: delegate(),
    student_guardians: delegate(),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
    fn(prisma),
  );
  prisma.extra_curricular_activities.findFirst.mockResolvedValue({
    id: ACTIVITY_ID,
  });
  return prisma;
}

/** Facts that all grant unless a test overrides them (no consent is ever cached). */
export function grantingFacts() {
  return {
    learnerExistsInLeaf: jest.fn().mockResolvedValue(true),
    learnerEligibleInLeaf: jest.fn().mockResolvedValue(true),
    readConsent: jest.fn().mockResolvedValue({
      state: 'GRANTED',
      consentRef: CONSENT_REF,
      checkedAt: CHECKED_AT,
      grantedAudience: GRANTED_AUDIENCE,
    }),
    readCustody: jest.fn().mockResolvedValue({
      state: 'RESOLVED',
      custodyRef: CUSTODY_REF,
      checkedAt: CHECKED_AT,
    }),
    readMediaScan: jest.fn().mockResolvedValue('USABLE'),
    readConfiguredCorrector: jest.fn().mockResolvedValue(null),
  };
}

export type FactsMock = ReturnType<typeof grantingFacts>;
export type { ActivityFactsPort };
