import { fenceRaw } from './research-fence.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { universityTestContext } from './university-test-context.spec-helper';
import { academicProgramme } from './academic-programme.spec-helper';

/**
 * Shared world for the university research `*.response-shape.spec.ts` files
 * (INV-CONTRACT-023). The fake Prisma answers every delegate call with a
 * `jest.fn()` (null for single reads, [] for lists, `{ count: 1 }` for bulk
 * writes) and runs `$transaction` callbacks on itself, so a spec drives the
 * real service and its real mapper and only sets the rows a path reads.
 * Fixture rows are typed with the Prisma model, so each carries exactly the
 * scalar columns the real client returns for a query without `select`.
 */

export const TENANT = '0b6f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b';
export const USER = '1c7a9b3f-2d4e-4f60-9b0c-1d2e3f4a5b6c';
export const ORG = '2d8bac40-3e5f-4071-8c1d-2e3f4a5b6c7d';
export const PROGRAMME = '3e9cbd51-4f60-4182-9d2e-3f4a5b6c7d8e';
export const PROJECT = '4fadce62-5071-4293-8e3f-4a5b6c7d8e9f';
export const STUDENT = '50bedf73-6182-43a4-9f4a-5b6c7d8e9fa0';
export const STAFF = '61cfe084-7293-44b5-8a5b-6c7d8e9fa0b1';
export const ROW_ID = '72d0f195-83a4-45c6-9b6c-7d8e9fa0b1c2';
export const OTHER_ID = '83e102a6-94b5-46d7-8c7d-8e9fa0b1c2d3';
export const INTENT = '94f213b7-a5c6-47e8-9d8e-9fa0b1c2d3e4';
export const AT = new Date('2026-03-02T09:30:00.000Z');
export const LATER = new Date('2026-09-30T17:00:00.000Z');

type Delegate = Record<string, jest.Mock>;
export type FakePrisma = Record<string, Delegate>;

function defaultResult(method: string): unknown {
  if (method === 'findMany') return [];
  if (method === 'updateMany' || method === 'deleteMany') return { count: 1 };
  return null;
}

function fakeDelegate(): Delegate {
  const methods: Delegate = {};
  return new Proxy(methods, {
    get(target, method: string) {
      target[method] ??= jest.fn().mockResolvedValue(defaultResult(method));
      return target[method];
    },
  });
}

/** A Prisma double whose delegates are created on first use. */
export function fakePrisma(): FakePrisma {
  const delegates: FakePrisma = {};
  const client: FakePrisma = new Proxy(delegates, {
    get(target, name: string) {
      if (name === 'then') return undefined;
      target[name] ??= fakeDelegate();
      return target[name];
    },
  });
  return client;
}

/** The fake as the `PrismaService` the services inject, with a working `$transaction`. */
export function asPrisma(fake: FakePrisma): PrismaService {
  const client = new Proxy(fake, {
    get(target, name: string) {
      if (name === '$transaction')
        return (run: (tx: unknown) => unknown) => Promise.resolve(run(client));
      if (name === '$queryRaw') return fenceRaw().$queryRaw;
      // The chained audit fact's per-tenant lock (feature 15 FR-003).
      if (name === '$executeRaw') return () => Promise.resolve(0);
      return target[name];
    },
  });
  return client as never;
}

/** A registrar-scoped caller in ORG (tenant-wide scope never applies here). */
export function researchContext(
  role: string = UserRole.REGISTRAR,
): UniversityAuthorizationContext {
  return universityTestContext(TENANT, USER, role, ORG);
}

/** Make `loadResearchProjectInScope` find PROJECT, supervised by STAFF, in ORG. */
export function seedProject(fake: FakePrisma, proposalVersion = 1): void {
  fake.research_projects.findFirst.mockResolvedValue({
    id: PROJECT,
    supervisor_id: STAFF,
    proposal_version: proposalVersion,
    academic_programs: academicProgramme(PROGRAMME, TENANT, ORG),
    student_program_enrollments: {
      student_id: STUDENT,
      program_id: OTHER_ID,
      programs: { organization_id: ORG },
    },
  });
}

/** Make the caller the STAFF row (the assigned supervisor). */
export function seedCallerStaff(fake: FakePrisma): void {
  fake.staff.findFirst.mockResolvedValue({ id: STAFF });
}

/** `create` echoes the written data over a full typed row, as Prisma does. */
export function createReturns<T extends object>(
  delegate: Delegate,
  row: T,
): void {
  delegate.create.mockImplementation(({ data }: { data: Partial<T> }) =>
    Promise.resolve({ ...row, ...data }),
  );
}

/** The `data` the service passed to `delegate.create` on its first call. */
export function createdData(delegate: Delegate): Record<string, unknown> {
  const [args] = delegate.create.mock.calls[0] as [
    { data: Record<string, unknown> },
  ];
  return args.data;
}

/** A capability service double that grants every capability. */
export function grantingCapability() {
  return {
    requireCapability: jest.fn().mockResolvedValue(undefined),
    holdsCapability: jest.fn().mockResolvedValue(true),
    fence: jest.fn().mockResolvedValue(undefined),
  };
}
