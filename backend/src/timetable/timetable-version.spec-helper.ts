/* Shared fixtures for the feature-89 timetable version specs. */
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

export const TENANT = '00000000-0000-4000-8000-0000000000a1';
export const ORG = '00000000-0000-4000-8000-0000000000b1';
export const ACTOR = '00000000-0000-4000-8000-0000000000c1';
export const DRAFT = '00000000-0000-4000-8000-0000000000d1';
export const PERIOD = '00000000-0000-4000-8000-0000000000e1';
export const POLICY_ID = '00000000-0000-4000-8000-0000000000f1';
export const VERSION = '00000000-0000-4000-8000-0000000000f2';
export const INTENT = '00000000-0000-4000-8000-0000000000f3';
export const SCOPE = { tenantWide: false, organizationIds: [ORG] };

export const POLICY = {
  id: POLICY_ID,
  version_no: 1,
  allocation_model: 'fixed_cohort',
  collision_rule: 'exception_allowed',
  margin_before_min: 10,
  margin_after_min: 0,
  notice_minutes: 60,
  custody_minutes: 1440,
  accommodation_version: 1,
  max_slots_per_version: 2000,
  max_slots_per_request: 500,
  created_at: new Date('2026-09-01T00:00:00Z'),
};

export const DRAFT_ROW = {
  id: DRAFT,
  name: 'Term 1',
  state: 'draft',
  period_id: PERIOD,
  school_timezone: 'Africa/Nairobi',
  revision: 1,
  base_version: 0,
  slot_count: 0,
  policy_version_id: POLICY_ID,
  validation_report: null,
};

export const PUBLISHED_ROW = {
  id: VERSION,
  version_no: 1,
  state: 'published',
  period_id: PERIOD,
  school_timezone: 'Africa/Nairobi',
  policy_versions: {
    policy_version_id: POLICY_ID,
    allocation_model: 'fixed_cohort',
    custody_minutes: 1440,
  },
  source_draft_id: DRAFT,
  supersedes: null,
  validated_at: new Date('2026-09-02T08:00:00Z'),
  validated_by: ACTOR,
  published_at: new Date('2026-09-02T09:00:00Z'),
  published_by: ACTOR,
};

export const SLOT = {
  slot_no: 1,
  class_section_id: '00000000-0000-4000-8000-000000000501',
  subject_id: '00000000-0000-4000-8000-000000000601',
  local_day: 1,
  local_start: new Date('1970-01-01T08:00:00Z'),
  local_end: new Date('1970-01-01T08:40:00Z'),
  local_date_from: new Date('2026-09-07T00:00:00Z'),
  local_date_to: new Date('2026-09-28T00:00:00Z'),
  room_id: '00000000-0000-4000-8000-000000000701',
  staff_ids: ['00000000-0000-4000-8000-000000000801'],
};

/** A Prisma double with the delegates the timetable version services touch. */
export function makePrisma() {
  const delegate = (...methods: string[]) =>
    Object.fromEntries(methods.map((m) => [m, jest.fn()]));
  const prisma: Record<string, unknown> = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: TENANT,
        organization_id: ORG,
        school_id: null,
      }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    terms: delegate('findFirst'),
    staff: delegate('findFirst'),
    students: delegate('findFirst'),
    course_enrollments: delegate('findMany'),
    tertiary_course_enrolments: { findMany: jest.fn().mockResolvedValue([]) },
    tertiary_offering_section_mappings: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    tertiary_course_enrolment_ends: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    student_enrollments: delegate('findFirst'),
    subjects: { findMany: jest.fn().mockResolvedValue([]) },
    facilities: { findMany: jest.fn().mockResolvedValue([]) },
    timetable_policy_versions: delegate('findFirst', 'create'),
    timetable_versions: delegate(
      'findFirst',
      'findFirstOrThrow',
      'create',
      'updateMany',
    ),
    timetable_version_slots: delegate(
      'findMany',
      'deleteMany',
      'createMany',
      'aggregate',
    ),
    timetable_publication_pointer: delegate('findFirst'),
    timetable_withdrawals: delegate('findFirst'),
    timetable_clash_exceptions: delegate('findFirst', 'findMany', 'create'),
    timetable_deliveries: delegate('findMany'),
    audit_logs: delegate('create'),
    ...auditFactsFake(),
    $queryRaw: jest.fn(),
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma as Record<string, Record<string, jest.Mock>> & {
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
}
