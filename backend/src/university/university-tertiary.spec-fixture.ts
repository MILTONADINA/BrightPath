import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
// Shared fixture for the feature 62 g4 row specs (FR-015..FR-019, US-62.6..8).
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { TertiaryCapabilityGrantSource } from './university-tertiary-ports';

export const TENANT = '62000000-0000-4000-8000-000000000001';
export const SCHOOL_A = '62000000-0000-4000-8000-00000000000a';
export const SCHOOL_B = '62000000-0000-4000-8000-00000000000b';
export const GROUP_ROOT = '62000000-0000-4000-8000-0000000000aa';
export const ACTOR = '62000000-0000-4000-8000-0000000000f1';
export const FACULTY = '62000000-0000-4000-8000-000000000f01';
export const DEPARTMENT = '62000000-0000-4000-8000-000000000d01';
export const STAFF = '62000000-0000-4000-8000-000000000501';
export const LEARNER = '62000000-0000-4000-8000-000000000601';

export const intent = (n: number) =>
  `62000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Caller scoped to explicit schools, or tenant-wide when `null`. */
export function tertiaryContext(
  organizationIds: string[] | null,
): UniversityAuthorizationContext {
  return {
    tenantId: TENANT,
    userId: ACTOR,
    roleRows:
      organizationIds === null
        ? [{ role: 'admin', organization_id: null }]
        : organizationIds.map((id) => ({ role: 'admin', organization_id: id })),
    organizationScope: {
      tenantWide: organizationIds === null,
      organizationIds: organizationIds ?? [],
    },
  };
}

const delegate = () => ({
  findFirst: jest.fn().mockResolvedValue(null),
  findFirstOrThrow: jest.fn(),
  findMany: jest.fn().mockResolvedValue([]),
  create: jest.fn(),
  createMany: jest.fn().mockResolvedValue({ count: 0 }),
  update: jest.fn(),
  updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  count: jest.fn().mockResolvedValue(0),
});

/**
 * A Prisma double. `organizations.findMany` answers only the tenant's
 * OPERATIONAL leaves (SCHOOL_A, SCHOOL_B by default; never the group root),
 * filtered by an explicit `id IN (...)` exactly as the real predicate would.
 * No grant table (user_roles, role grants) is present: touching one throws.
 */
export function tertiaryPrisma(
  operationalLeaves: string[] = [SCHOOL_A, SCHOOL_B],
) {
  const prisma = {
    organizations: {
      findMany: jest.fn(({ where }: { where?: { id?: { in?: string[] } } }) => {
        const filter = where?.id?.in;
        return Promise.resolve(
          operationalLeaves
            .filter((id) => !filter || filter.includes(id))
            .map((id) => ({ id })),
        );
      }),
    },
    faculties: delegate(),
    academic_departments: delegate(),
    course_enrollments: delegate(),
    course_offerings: delegate(),
    staff: delegate(),
    students: delegate(),
    faculty_versions: delegate(),
    department_versions: delegate(),
    academic_office_appointments: delegate(),
    registration_preparation_cases: delegate(),
    registration_checklist_items: delegate(),
    registration_evidence_bindings: delegate(),
    audit_logs: delegate(),
    ...auditFactsTableFake(),
    $queryRaw: jest.fn().mockResolvedValue([{ locked: 1 }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    // No tenant row: the timezone resolver falls back to UTC.
    tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

export type TertiaryPrismaDouble = ReturnType<typeof tertiaryPrisma>;

export const allowAllGrants = (): TertiaryCapabilityGrantSource => ({
  isGranted: jest.fn().mockResolvedValue(true),
});

/** Assert a DomainException-style rejection by its registered code string. */
export async function expectCode(promise: Promise<unknown>, code: string) {
  // toMatchObject matches nested objects as subsets, so `response` may carry more.
  await expect(promise).rejects.toMatchObject({
    response: { code },
  });
}

export const facultyVersionRow = (overrides: Record<string, unknown> = {}) => ({
  id: intent(9001),
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  stable_id: FACULTY,
  version_no: 1,
  supersedes_id: null,
  faculty_name: 'Faculty of Science',
  faculty_code: 'SCI',
  description: null,
  publication_state: 'draft',
  published_at: null,
  published_by: null,
  intent_id: intent(1),
  intent_digest: 'digest',
  created_by: ACTOR,
  created_at: new Date('2026-11-12T08:00:00Z'),
  ...overrides,
});
