/**
 * Feature 96 (FR-013/FR-014 screen behaviour) and INV-TENANCY-003: GET /students
 * may name one school. The name is never trusted by itself: it must be a school
 * the caller already reads, and it only narrows the caller's own scope.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the predicates evaluated here
 * are the only isolation on this path.
 */
import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { matches } from '../auth/role-grants/role-grants.spec-helper';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { StudentsCoreService } from './students-core.service';
import type { StudentsListReadRequest } from './students-list-read.guard';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

type Row = Record<string, unknown>;

const TENANT = '10000000-0000-4000-8000-000000000001';
const ACTOR = '20000000-0000-4000-8000-000000000001';
const SCHOOL_A = '30000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '30000000-0000-4000-8000-00000000000b';

const learner = (id: string, organizationId: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: organizationId,
  deleted_at: null,
  admission_number: id,
  updated_at: new Date('2026-12-01T00:00:00Z'),
});

const ROWS = [learner('a-learner', SCHOOL_A), learner('b-learner', SCHOOL_B)];

function harness() {
  const hit = (where?: Row) => ROWS.filter((row) => matches(row, where));
  const students = {
    findMany: jest.fn(async (args: { where?: Row }) => hit(args.where)),
    count: jest.fn(async (args: { where?: Row }) => hit(args.where).length),
    findFirst: jest.fn(async (args: { where?: Row }) => hit(args.where).at(-1)),
  };
  const prisma = {
    students,
    profiles: { findUnique: jest.fn(async () => ({ tenant_id: TENANT })) },
    // The reader is a teacher with no staff row: their scope matches nothing.
    staff: { findMany: jest.fn(async () => []) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ students }),
    ),
  };
  const controller = new StudentsController(
    new StudentsService(
      new StudentsCoreService(prisma as never),
      {} as never,
      {} as never,
    ),
  );
  return { controller, students };
}

const request = (
  authorizedRoleRows: ActorRoleRow[],
  studentsListGrantSchools?: string[],
): StudentsListReadRequest => ({
  user: { sub: ACTOR, tenant_id: TENANT },
  authorizedRoleRows,
  studentsListGrantSchools,
});

const admin = (organizationId: string | null): ActorRoleRow => ({
  role: 'admin',
  organization_id: organizationId,
});

const query = (organizationId?: string): ListStudentsQueryDto =>
  Object.assign(
    new ListStudentsQueryDto(),
    organizationId ? { organization_id: organizationId } : {},
  );

const ids = async (req: StudentsListReadRequest, school?: string) => {
  const { controller } = harness();
  const page = await controller.findAll(req, query(school));
  return page.data.map((row) => row.id);
};

describe('INV-TENANCY-003 GET /students for one named school', () => {
  it('a tenant-wide reader naming school A is not listed school B learners', async () => {
    await expect(ids(request([admin(null)]), SCHOOL_A)).resolves.toEqual([
      'a-learner',
    ]);
  });

  it('a reader of two schools gets only the named one', async () => {
    const both = request([admin(SCHOOL_A), admin(SCHOOL_B)]);
    await expect(ids(both, SCHOOL_B)).resolves.toEqual(['b-learner']);
  });

  it('a school outside what the caller reads is refused and nothing is read', async () => {
    const { controller, students } = harness();
    await expect(
      controller.findAll(request([admin(SCHOOL_A)]), query(SCHOOL_B)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(students.findMany).not.toHaveBeenCalled();
    expect(students.count).not.toHaveBeenCalled();
  });

  it('a grant-only caller reads the named granted school and no other', async () => {
    const granted = request([], [SCHOOL_A]);
    await expect(ids(granted, SCHOOL_A)).resolves.toEqual(['a-learner']);
    await expect(ids(granted, SCHOOL_B)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('naming a school never widens a teacher past the learners they teach', async () => {
    const teacher = request([{ role: 'teacher', organization_id: SCHOOL_A }]);
    await expect(ids(teacher, SCHOOL_A)).resolves.toEqual([]);
    await expect(ids(teacher, SCHOOL_B)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('a request that names no school is unchanged', async () => {
    await expect(ids(request([admin(null)]))).resolves.toEqual([
      'a-learner',
      'b-learner',
    ]);
  });

  it('the query accepts organization_id as a UUID and nothing else', async () => {
    const check = (organization_id: string) =>
      validate(plainToInstance(ListStudentsQueryDto, { organization_id }), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    await expect(check(SCHOOL_A)).resolves.toEqual([]);
    await expect(check('school-a')).resolves.toMatchObject([
      {
        property: 'organization_id',
        constraints: { isUuid: expect.any(String) },
      },
    ]);
  });
});
