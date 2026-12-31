import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ForbiddenException,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../roles.guard';
import { AcademicAssignmentVersionController } from '../../academic-versions/academic-assignment-version.controller';
import { MiscStaffClassTeacherController } from '../../misc/misc-staff-class-teacher.controller';
import { assignExactClassTeacher } from '../../misc/misc-staff-assignment-write.helper';
import { TimetableTeacherAssignmentController } from '../../timetable/timetable-teacher-assignment.controller';
import { assignTimetableTeacher } from '../../timetable/timetable-teacher-assignment.helper';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from './school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  OPERATOR,
  SCHOOL_A,
  seedGrant,
  STAFF,
  TENANT_A,
} from './role-grants.spec-helper';

/**
 * Grant-rewire review F4 (OWNER-GRANT-001): writers that widen the
 * teacher-assigned cohort (class teacher, subject teacher, staff assignment
 * versions) are admitted by BP-ACADEMIC-ASSIGNMENT-001 from the role-grant
 * store and confined to the granted schools, never by a user_roles label.
 */
const WRITERS = [
  MiscStaffClassTeacherController,
  TimetableTeacherAssignmentController,
  AcademicAssignmentVersionController,
];
const SRC = join(__dirname, '..', '..');
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };

function ctx(req: unknown): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('GRANT-REV-F4 teacher-assignment writers decide from the role-grant store', () => {
  it.each(WRITERS.map((c) => [c.name, c]))(
    'GRANT-REV-F4-1 %s is guarded by SchoolCapabilityGuard(BP-ACADEMIC-ASSIGNMENT-001), not RolesGuard',
    (_n, ctor) => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, ctor) as unknown[];
      expect(guards).toContain(SchoolCapabilityGuard);
      expect(guards).not.toContain(RolesGuard);
      expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, ctor)).toEqual([
        'BP-ACADEMIC-ASSIGNMENT-001',
      ]);
    },
  );

  it('GRANT-REV-F4-2 the label-gated controllers no longer route the assignment writes', () => {
    const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8');
    expect(read('misc/misc-staff-import.controller.ts')).not.toMatch(
      /assign-class-teacher|assignClassTeacher/,
    );
    expect(read('timetable/timetable-entries.controller.ts')).not.toMatch(
      /assign-teacher|assignTeacher/,
    );
    expect(
      read('timetable/timetable-teacher-assignment.helper.ts'),
    ).not.toMatch(
      /resolveTimetableOrganizationScope|TIMETABLE_WRITE_ROLES|\.user_roles\b/,
    );
  });

  it('GRANT-REV-F4-3 a teacher grant is refused and a school administrator grant admitted at its school only', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      granted_by: OPERATOR,
    });
    const guard = new SchoolCapabilityGuard(
      {
        getAllAndOverride: (k: string) =>
          k === SCHOOL_CAPABILITY_KEY
            ? ['BP-ACADEMIC-ASSIGNMENT-001']
            : undefined,
      } as unknown as Reflector,
      db as never,
    );
    await expect(
      guard.canActivate(ctx({ user: { sub: STAFF, tenant_id: TENANT_A } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const req: { user: object; organizationScope?: unknown } = {
      user: { sub: ADMIN, tenant_id: TENANT_A },
    };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.organizationScope).toEqual(SCOPE_A);
  });

  it('GRANT-REV-F4-4 class-teacher assignment predicates the teacher and the section on the granted schools', async () => {
    const prisma = {
      staff: { findFirst: jest.fn(async () => ({ id: 'staff-1' })) },
      class_sections: {
        findFirst: jest.fn(async () => ({
          id: 'sec-1',
          class_teacher_id: null,
          classes: { organization_id: SCHOOL_A },
          programs: null,
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
      tenants: {
        findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
    await assignExactClassTeacher(
      prisma as never,
      TENANT_A,
      SCOPE_A,
      { classSectionId: 'sec-1', teacherId: 'u-9' } as never,
      ADMIN,
    );
    const granted = {
      tenant_id: TENANT_A,
      organization_id: { in: [SCHOOL_A] },
    };
    expect(prisma.class_sections.findFirst.mock.calls[0]).toEqual([
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_A,
          OR: [{ classes: { is: granted } }, { programs: { is: granted } }],
        }),
      }),
    ]);
    // The teacher is eligible staff of the section's own school.
    expect(prisma.staff.findFirst.mock.calls[0]).toEqual([
      expect.objectContaining({
        where: {
          AND: [
            expect.objectContaining({
              tenant_id: TENANT_A,
              organization_id: SCHOOL_A,
            }),
            { user_id: 'u-9' },
          ],
        },
      }),
    ]);
  });

  it('GRANT-REV-F4-5 an empty grant scope assigns nothing and reads nothing', async () => {
    const empty = { tenantWide: false, organizationIds: [] };
    const prisma = {
      staff: { findFirst: jest.fn() },
      class_sections: { findFirst: jest.fn(), update: jest.fn() },
      subjects: { findFirst: jest.fn() },
      class_subjects: { upsert: jest.fn() },
    };
    await expect(
      assignExactClassTeacher(
        prisma as never,
        TENANT_A,
        empty,
        { classSectionId: 's', teacherId: 't' } as never,
        ADMIN,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assignTimetableTeacher(
        prisma as never,
        TENANT_A,
        { userId: 'u', subjectId: 's', classId: 'c' },
        empty,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.class_subjects.upsert).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F4-6 subject-teacher assignment confines staff, section and subject to the granted schools', async () => {
    const prisma = {
      staff: { findFirst: jest.fn(async () => null) },
      class_sections: { findFirst: jest.fn(async () => ({ id: 'c' })) },
      subjects: { findFirst: jest.fn(async () => ({ id: 's' })) },
      class_subjects: { upsert: jest.fn() },
    };
    await expect(
      assignTimetableTeacher(
        prisma as never,
        TENANT_A,
        { userId: 'u', subjectId: 's', classId: 'c' },
        SCOPE_A,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.staff.findFirst.mock.calls[0]).toEqual([
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: { in: [SCHOOL_A] } }),
      }),
    ]);
    expect(prisma.class_subjects.upsert).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F4-7 the moved routes pass the guard scope and session tenant through; no tenant refuses', async () => {
    const write = { assignClassTeacher: jest.fn(async () => ({ id: 'sec' })) };
    const timetable = { assignTeacher: jest.fn(async () => ({})) };
    const req = {
      user: { sub: ADMIN, tenant_id: TENANT_A },
      organizationScope: SCOPE_A,
    } as never;
    await new MiscStaffClassTeacherController(
      write as never,
    ).assignClassTeacher({} as never, req);
    await new TimetableTeacherAssignmentController(
      timetable as never,
    ).assignTeacher({} as never, req);
    expect(write.assignClassTeacher).toHaveBeenCalledWith(
      TENANT_A,
      SCOPE_A,
      {},
      ADMIN,
    );
    expect(timetable.assignTeacher).toHaveBeenCalledWith(TENANT_A, {}, SCOPE_A);
    const noTenant = { user: { sub: ADMIN } } as never;
    expect(() =>
      new MiscStaffClassTeacherController(write as never).assignClassTeacher(
        {} as never,
        noTenant,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      new TimetableTeacherAssignmentController(
        timetable as never,
      ).assignTeacher({} as never, noTenant),
    ).toThrow(ForbiddenException);
  });
});
