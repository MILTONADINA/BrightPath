/**
 * In-memory stand-in for the Prisma surface the academic version services touch.
 * Every delegate is a jest.fn so specs can assert the tenant and school predicates
 * on each query and the exact writes performed.
 */
export function createAcademicVersionDb() {
  const db = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    academic_calendar_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    academic_calendar_terms: { create: jest.fn(), findMany: jest.fn() },
    academic_cohort_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    academic_assignment_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    academic_version_intents: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const prisma = {
    ...db,
    $transaction: jest.fn((fn: (tx: typeof db) => unknown) => fn(db)),
  };
  prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  prisma.user_roles.findMany.mockResolvedValue([
    { role: 'principal', organization_id: 'org-1' },
  ]);
  prisma.organizations.findFirst.mockResolvedValue({
    id: 'org-1',
    type: 'school',
  });
  return { db, prisma };
}

export type AcademicVersionDb = ReturnType<
  typeof createAcademicVersionDb
>['db'];
