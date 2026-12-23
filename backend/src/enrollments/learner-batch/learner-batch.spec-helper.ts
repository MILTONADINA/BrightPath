import type { Feature96LearnerBatchItemDto } from './dto/learner-batch-create.dto';
import type { LearnerBatchItemContext } from './learner-batch-item-commit.helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const YEAR = '44444444-4444-4444-8444-444444444444';
export const GRADE = '55555555-5555-4555-8555-555555555555';
export const SECTION = '66666666-6666-4666-8666-666666666666';
export const BATCH = '77777777-7777-4777-8777-777777777777';
export const ACTOR = '88888888-8888-4888-8888-888888888888';
export const INTENT = '99999999-9999-4999-8999-999999999999';

/** A published enrolment-prerequisite policy (feature-96 FR-003/FR-004 gate). */
export const PUBLISHED_POLICY = {
  id: 'policy-1',
  configuration: { prerequisite_kinds: ['EXISTING_LEARNER_RECORD'] },
};

export function rosterItem(
  n: number,
  overrides: Partial<Feature96LearnerBatchItemDto> = {},
): Feature96LearnerBatchItemDto {
  return {
    learner_number: `LN-${n}`,
    first_name: `First${n}`,
    last_name: `Last${n}`,
    grade_level_id: GRADE,
    class_section_id: SECTION,
    status: 'enrolled',
    date_of_birth: '2015-01-01',
    gender: 'female',
    ...overrides,
  };
}

/** Prisma double for the no-effect validation pass. */
export function validationPrisma(
  opts: {
    yearExists?: boolean;
    students?: Array<{
      admission_number: string;
      current_status: string;
      organization_id?: string;
      deleted_at?: Date | null;
    }>;
  } = {},
) {
  return {
    academic_years: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.yearExists === false ? null : { id: YEAR }),
    },
    grade_levels: { findMany: jest.fn().mockResolvedValue([{ id: GRADE }]) },
    class_sections: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: SECTION, grade_level_id: GRADE }]),
    },
    students: {
      findMany: jest.fn().mockResolvedValue(
        (opts.students ?? []).map((s) => ({
          organization_id: SCHOOL,
          deleted_at: null,
          ...s,
        })),
      ),
      create: jest.fn(),
    },
    student_enrollments: { create: jest.fn(), createMany: jest.fn() },
  };
}

export function itemContext(
  overrides: Partial<LearnerBatchItemContext> = {},
): LearnerBatchItemContext {
  return {
    tenantId: TENANT,
    organizationId: SCHOOL,
    academicYearId: YEAR,
    batchId: BATCH,
    leaseOwner: 'lease-1',
    actorId: ACTOR,
    enrollmentDate: new Date('2026-11-10'),
    ...overrides,
  };
}

export interface ItemTxOptions {
  leaseHeld?: boolean;
  item?: Record<string, unknown> | null;
  capacity?: number | null;
  activeInSection?: number;
  learner?: {
    id: string;
    organization_id: string;
    current_status: string;
    deleted_at: Date | null;
  } | null;
  activeEnrollment?: boolean;
}

/** Transaction double for one item's Serializable commit. */
export function itemTx(opts: ItemTxOptions = {}) {
  const item =
    opts.item === undefined
      ? {
          item_index: 0,
          learner_number: 'LN-0',
          first_name: 'First0',
          last_name: 'Last0',
          grade_level_id: GRADE,
          class_section_id: SECTION,
          date_of_birth: new Date('2015-01-01'),
          gender: 'female',
          outcome: 'pending',
        }
      : opts.item;
  return {
    organizations: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: SCHOOL, type: 'school', parent_organization_id: null },
        ]),
    },
    learner_batches: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.leaseHeld === false ? null : { id: BATCH }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    learner_batch_items: {
      findFirst: jest.fn().mockResolvedValue(item),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        id: SECTION,
        capacity: opts.capacity === undefined ? 40 : opts.capacity,
        grade_level_id: GRADE,
        academic_year_id: YEAR,
        is_active: true,
      },
    ]),
    grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: GRADE }) },
    students: {
      findFirst: jest.fn().mockResolvedValue(opts.learner ?? null),
      create: jest.fn().mockResolvedValue({ id: 'student-new' }),
    },
    student_enrollments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.activeEnrollment ? { id: 'enr-old' } : null),
      count: jest.fn().mockResolvedValue(opts.activeInSection ?? 0),
      create: jest.fn().mockResolvedValue({ id: 'enr-new' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

/** Recursively collect every string value written to an audit row. */
export function auditStrings(auditCreate: jest.Mock): string {
  return JSON.stringify(auditCreate.mock.calls.map((c: unknown[]) => c[0]));
}
