import type { PrismaService } from '../prisma/prisma.service';
import type {
  LmsAccommodationSource,
  LmsAnswerStore,
  LmsQuizCapabilityGrants,
  LmsQuizDraft,
  LmsQuizDraftSource,
} from './lms-quiz-journey-ports';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/** Shared mocks for the BPB-LMS-QUIZ-JOURNEY specs (excluded from coverage as *.spec-helper.ts). */

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const TEACHER = '44444444-4444-4444-8444-444444444444';
export const LEARNER_USER = '55555555-5555-4555-8555-555555555555';
export const LEARNER = '66666666-6666-4666-8666-666666666666';
export const QUIZ = '77777777-7777-4777-8777-777777777777';
export const SECTION = '88888888-8888-4888-8888-888888888888';
export const SUBJECT = '99999999-9999-4999-8999-999999999999';
export const PUBLICATION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const ATTEMPT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const Q1 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
export const Q4 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';

export const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

type Model = Record<string, jest.Mock>;

function model(...methods: string[]): Model {
  return Object.fromEntries(methods.map((m) => [m, jest.fn()]));
}

export function mockPrisma() {
  const tx = staffedAt(
    {
      lms_quiz_publications: model('findFirst', 'findMany', 'create'),
      lms_quiz_cohort_members: model('findFirst', 'createMany'),
      lms_attempt_authorizations: model('findFirst', 'create'),
      lms_attempt_timing: model(
        'findFirst',
        'findMany',
        'count',
        'create',
        'updateMany',
      ),
      lms_attempt_extensions: model('findFirst', 'create'),
      lms_attempt_reconciliations: model('findFirst', 'create'),
      class_subjects: model('findFirst', 'findMany'),
      student_enrollments: model('findFirst', 'findMany'),
      students: model('findFirst'),
      audit_logs: model('create'),
    },
    SCHOOL,
  );
  tx.lms_quiz_cohort_members.createMany.mockResolvedValue({ count: 0 });
  tx.audit_logs.create.mockResolvedValue({});
  tx.lms_attempt_timing.updateMany.mockResolvedValue({ count: 1 });
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma: prisma as unknown as PrismaService & typeof tx };
}

export function approvedDraft(
  overrides: Partial<LmsQuizDraft> = {},
): LmsQuizDraft {
  return {
    quizId: QUIZ,
    organizationId: SCHOOL,
    classSectionId: SECTION,
    subjectId: SUBJECT,
    baseVersion: 3,
    questions: [1, 2, 3, 4].map((n) => ({
      questionId: `dddddddd-dddd-4ddd-8ddd-ddddddddddd${n}`,
      questionVersionId: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee${n}`,
      position: n,
      hasAccessibleAlternative: true,
    })),
    policies: (
      ['timing', 'attempt', 'scoring', 'accommodation', 'integrity'] as const
    ).map((kind) => ({
      kind,
      policyVersionId: `policy-${kind}`,
      approved: true,
      current: true,
    })),
    durationSeconds: 1800,
    attemptAllowance: 2,
    capAtWindowClose: true,
    requestedModes: ['online'],
    ...overrides,
  };
}

export function ports(
  draft: LmsQuizDraft | null = approvedDraft(),
  granted = true,
) {
  const drafts: jest.Mocked<LmsQuizDraftSource> = {
    loadDraft: jest.fn().mockResolvedValue(draft),
  };
  const grants: jest.Mocked<LmsQuizCapabilityGrants> = {
    holds: jest.fn().mockResolvedValue(granted),
  };
  const answers: jest.Mocked<LmsAnswerStore> = {
    save: jest.fn().mockResolvedValue({ kind: 'saved' }),
    countAcknowledged: jest.fn().mockResolvedValue(0),
  };
  const accommodations: jest.Mocked<LmsAccommodationSource> = {
    currentFor: jest.fn().mockResolvedValue(null),
  };
  return { drafts, grants, answers, accommodations };
}

export function publicationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PUBLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    quiz_id: QUIZ,
    version_no: 1,
    base_version: 3,
    class_section_id: SECTION,
    subject_id: SUBJECT,
    question_snapshot: [1, 2, 3, 4].map((n) => ({
      question_id: `dddddddd-dddd-4ddd-8ddd-ddddddddddd${n}`,
      question_version_id: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee${n}`,
      position: n,
    })),
    policy_snapshot: [],
    duration_seconds: 1800,
    attempt_allowance: 2,
    cap_at_window_close: true,
    timezone: 'Africa/Nairobi',
    window_opens_at: new Date(Date.now() - 3_600_000),
    window_closes_at: new Date(Date.now() + 8 * 3_600_000),
    cohort_size: 2,
    request_digest: 'x',
    created_at: new Date(),
    ...overrides,
  };
}

export function attemptRow(overrides: Record<string, unknown> = {}) {
  const started = new Date(Date.now() - 600_000);
  return {
    id: ATTEMPT,
    publication_id: PUBLICATION,
    learner_id: LEARNER,
    attempt_no: 1,
    status: 'in_progress',
    server_started_at: started,
    base_deadline_at: new Date(started.getTime() + 1_800_000),
    server_deadline_at: new Date(started.getTime() + 1_800_000),
    extension_seconds_total: 0,
    last_sequence: 3,
    monotonic_samples: [],
    final_at: null,
    row_version: 4,
    ...overrides,
  };
}

/** Recursively collect every key of a response; used to prove no key/result field leaks. */
export function allKeys(
  value: unknown,
  acc: Set<string> = new Set(),
): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => allKeys(v, acc));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      acc.add(k);
      allKeys(v, acc);
    }
  }
  return acc;
}
