import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';

/** Shared fixtures for the feature 64 row specs (excluded from coverage by name). */
export const TENANT = '00000000-0000-4000-8000-000000000001';
export const ORG = '00000000-0000-4000-8000-000000000002';
export const OTHER_ORG = '00000000-0000-4000-8000-000000000003';
export const ASSIGNMENT = '00000000-0000-4000-8000-000000000004';
export const CLASS = '00000000-0000-4000-8000-000000000005';
export const TEACHER = '00000000-0000-4000-8000-000000000006';
export const LEARNER = '00000000-0000-4000-8000-000000000007';
export const STUDENT = '00000000-0000-4000-8000-000000000008';
export const INTENT = '00000000-0000-4000-8000-000000000009';
export const VERSION = '00000000-0000-4000-8000-00000000000a';
export const PUBLICATION = '00000000-0000-4000-8000-00000000000b';
export const ATTEMPT = '00000000-0000-4000-8000-00000000000c';
export const RESULT = '00000000-0000-4000-8000-00000000000d';

const MODELS = [
  'lms_assignments',
  'class_subjects',
  'user_roles',
  'students',
  'tenants',
  'audit_logs',
  'assignment_versions',
  'assignment_publications',
  'assignment_audience_members',
  'assignment_deliveries',
  // Feature 65 attempt model (DC-1): the journey reads these, never writes an attempt.
  'lms_assignment_attempts',
  'lms_attempt_versions',
  'lms_submission_receipts',
  'lms_lateness_facts',
  'lms_assignment_policy_versions',
  'assignment_extensions',
  'assignment_lateness_facts',
  'assignment_results',
  'assignment_result_reads',
] as const;

type MockModel = Record<
  'findFirst' | 'findMany' | 'count' | 'create' | 'createMany' | 'updateMany',
  jest.Mock
>;
export type JourneyPrismaMock = Record<(typeof MODELS)[number], MockModel> & {
  $transaction: jest.Mock;
};

export function journeyPrismaMock(): JourneyPrismaMock {
  const mock = {} as JourneyPrismaMock;
  for (const model of MODELS) {
    mock[model] = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
  }
  mock.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(mock));
  return staffedAt(mock, ORG, OTHER_ORG);
}

export function asPrisma(mock: JourneyPrismaMock): PrismaService {
  return mock as unknown as PrismaService;
}

/** The assignment exists in TENANT and its class sits in leaf ORG. */
export function withAssignment(
  mock: JourneyPrismaMock,
  overrides: Partial<{
    due_date: Date | null;
    max_score: Prisma.Decimal | null;
    org: string;
  }> = {},
): void {
  mock.lms_assignments.findFirst.mockResolvedValue({
    id: ASSIGNMENT,
    class_id: CLASS,
    subject_id: null,
    title: 'Essay',
    description: 'Write an essay',
    instructions: null,
    max_score:
      'max_score' in overrides ? overrides.max_score : new Prisma.Decimal(20),
    due_date: 'due_date' in overrides ? overrides.due_date : null,
    classes: { tenant_id: TENANT, organization_id: overrides.org ?? ORG },
  });
}

/** Caller holds a current teaching assignment and a role row in ORG. */
export function withStaffAssignment(mock: JourneyPrismaMock): void {
  mock.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
  mock.user_roles.findMany.mockResolvedValue([
    { role: 'teacher', organization_id: ORG },
  ]);
}

/** Caller is the enrolled learner STUDENT in the latest publication's audience. */
export function withEnrolledLearner(
  mock: JourneyPrismaMock,
  due: Date | null = null,
): void {
  mock.students.findFirst.mockResolvedValue({ id: STUDENT });
  mock.assignment_publications.findFirst.mockResolvedValue({
    id: PUBLICATION,
    version_id: VERSION,
    published_at: new Date('2026-11-01T08:00:00Z'),
  });
  mock.assignment_audience_members.findFirst.mockResolvedValue({ id: 'aud-1' });
  mock.assignment_versions.findFirst.mockResolvedValue({
    id: VERSION,
    version_no: 1,
    title: 'Essay',
    instructions: 'Write an essay',
    max_score: new Prisma.Decimal(20),
    due_at: due,
    resource_refs: [],
  });
}

/** The DomainException code thrown by a promise. */
export async function codeOf(
  promise: Promise<unknown>,
): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    const body = (error as { getResponse?: () => unknown }).getResponse?.();
    return (body as { code?: string } | undefined)?.code;
  }
}

/**
 * DC-1 (stage3 merge of feature 65): the journey reads feature 65's attempt
 * row (`lms_assignment_attempts`), bound to a policy VERSION number rather
 * than an assignment_versions id. `maxScore` is that policy version's bound;
 * null leaves the policy unpublished so the assignment's own max_score bounds.
 */
export function withScopedAttempt(
  mock: JourneyPrismaMock,
  overrides: Partial<{
    org: string;
    studentId: string;
    state: string;
    policyVersion: number;
    maxScore: Prisma.Decimal | null;
  }> = {},
): void {
  mock.lms_assignment_attempts.findFirst.mockResolvedValue({
    id: ATTEMPT,
    assignment_id: ASSIGNMENT,
    student_id: overrides.studentId ?? STUDENT,
    organization_id: overrides.org ?? ORG,
    policy_version: overrides.policyVersion ?? 1,
    state: overrides.state ?? 'submitted',
  });
  const maxScore =
    'maxScore' in overrides ? overrides.maxScore : new Prisma.Decimal(20);
  mock.lms_assignment_policy_versions.findFirst.mockResolvedValue(
    maxScore === null ? null : { id: VERSION, max_score: maxScore },
  );
}
