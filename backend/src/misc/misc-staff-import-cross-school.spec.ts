import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  StaffImportAssignHodDto,
  StaffImportCheckEmailDto,
  StaffImportCheckEmployeeNumberDto,
  StaffImportStaffRecordDto,
} from './dto/misc-staff-import.dto';
import { MiscStaffImportController } from './misc-staff-import.controller';
import { MiscStaffImportReadService } from './misc-staff-import-read.service';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';
import {
  buildPrismaDouble,
  type Row,
} from './misc-staff-import-cross-school.spec-helper';

/**
 * SEC-010 (AZ-004, AZ-005, AZ-007): the staff-import routes act inside the
 * caller's school, not across the tenant. Two schools of ONE tenant (A, B)
 * and a second tenant (C). The Prisma double evaluates every `where`, so a
 * dropped tenant/school predicate hands back the foreign row.
 */
const T1 = 'tenant-1';
const T2 = 'tenant-2';
const A = 'school-a';
const B = 'school-b';
const C = 'school-c';
const SCOPE_A: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A],
};
const SCOPE_C: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [C],
};
const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const NO_AUTHORITY: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

const pending = { confirmed_at: null, last_sign_in_at: null };

function fixtures(): Record<string, Row[]> {
  const staffA = {
    id: 'staff-a',
    tenant_id: T1,
    organization_id: A,
    user_id: 'teacher-a',
    staff_number: 'NA',
    designation: 'Teacher',
    employment_status: 'active',
    deleted_at: null,
  };
  const staffB = {
    id: 'staff-b',
    tenant_id: T1,
    organization_id: B,
    user_id: 'teacher-b',
    staff_number: 'NB',
    designation: 'Original',
    employment_status: 'active',
    deleted_at: null,
  };
  const staffGoneA = {
    id: 'staff-gone-a',
    tenant_id: T1,
    organization_id: A,
    user_id: 'gone-a',
    staff_number: 'NG',
    designation: 'Teacher',
    employment_status: 'terminated',
    deleted_at: null,
  };
  const profile = (id: string, org: string, extra: Row = {}): Row => ({
    id,
    tenant_id: T1,
    school_id: org,
    organization_id: org,
    email: `${id}@x.test`,
    full_name: id,
    phone: null,
    created_at: new Date('2026-01-01T00:00:00Z'),
    staff: [],
    users: { confirmed_at: new Date(), last_sign_in_at: new Date() },
    ...extra,
  });
  return {
    tenants: [{ id: T1, timezone: 'Africa/Nairobi' }],
    organizations: [
      { id: A, tenant_id: T1 },
      { id: B, tenant_id: T1 },
      { id: C, tenant_id: T2 },
    ],
    profiles: [
      profile('admin-a', A),
      {
        ...profile('admin-c', C),
        tenant_id: T2,
      },
      profile('teacher-a', A, { staff: [staffA], users: pending }),
      profile('teacher-b', B, { staff: [staffB], users: pending }),
      profile('learner-a', A),
      profile('learner-b', B),
      profile('role-only-a', A),
      profile('role-only-b', B),
      profile('gone-a', A, { staff: [staffGoneA] }),
    ],
    staff: [staffA, staffB, staffGoneA],
    user_roles: [
      {
        id: 'r3',
        tenant_id: T1,
        user_id: 'role-only-b',
        organization_id: B,
        role: 'teacher',
      },
      {
        id: 'r1',
        tenant_id: T1,
        user_id: 'role-only-a',
        organization_id: A,
        role: 'teacher',
      },
      {
        id: 'r2',
        tenant_id: T1,
        user_id: 'learner-b',
        organization_id: B,
        role: 'student',
      },
    ],
    // dept-b-science is listed FIRST: an unscoped by-name lookup picks it.
    departments: [
      {
        id: 'dept-b-science',
        tenant_id: T1,
        organization_id: B,
        school_id: B,
        name: 'Science',
        is_active: true,
        head_of_department_id: 'staff-b',
      },
      {
        id: 'dept-a-science',
        tenant_id: T1,
        organization_id: A,
        school_id: A,
        name: 'Science',
        is_active: true,
        head_of_department_id: null,
      },
      {
        id: 'dept-b-maths',
        tenant_id: T1,
        organization_id: B,
        school_id: B,
        name: 'Maths',
        is_active: true,
        head_of_department_id: null,
      },
    ],
    hod_assignments: [
      {
        id: 'ha-b',
        tenant_id: T1,
        department_id: 'dept-b-science',
        user_id: 'teacher-b',
        start_date: new Date('2026-01-01'),
        end_date: null,
      },
    ],
    class_sections: [
      {
        id: 'sec-a',
        tenant_id: T1,
        name: '1A',
        is_active: true,
        classes: { organization_id: A },
        programs: null,
      },
      {
        id: 'sec-b',
        tenant_id: T1,
        name: '9B',
        is_active: true,
        classes: { organization_id: B },
        programs: null,
      },
    ],
  };
}

describe('SEC-010 staff import is confined to the caller school', () => {
  let tables: Record<string, Row[]>;
  let controller: MiscStaffImportController;

  beforeEach(async () => {
    tables = fixtures();
    const module = await Test.createTestingModule({
      controllers: [MiscStaffImportController],
      providers: [
        MiscStaffImportReadService,
        MiscStaffImportWriteService,
        { provide: PrismaService, useValue: buildPrismaDouble(tables) },
        { provide: 'SUPABASE_CLIENT', useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscStaffImportController);
  });

  const as = (sub: string, scope?: ActorOrganizationScope) => ({
    user: { sub },
    req: { organizationScope: scope },
  });
  const row = (table: string, id: string) =>
    tables[table].find((r) => r.id === id) as Row;
  const hodDto = (departmentName: string, hodId: string) =>
    Object.assign(new StaffImportAssignHodDto(), { departmentName, hodId });
  const recordDto = (profileId: string, employeeNumber?: string) =>
    Object.assign(new StaffImportStaffRecordDto(), {
      profileId,
      employeeNumber,
    });

  describe('AZ-007 read routes', () => {
    it('departments: school A lists only its own', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      const out = await controller.getDepartments(user, req);
      expect(out).toEqual([{ name: 'Science' }]);
    });

    it('classes: school A lists only its own', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      expect(await controller.getClasses(user, req)).toEqual([
        { name: '1A', program: null },
      ]);
    });

    it('imported-without-auth: pending staff of school B are not returned', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      const out = await controller.getImportedStaffWithoutAuth(user, req);
      expect(out.map((r) => r.id)).toEqual(['teacher-a']);
    });

    it('check-email: a school-B address answers like an unknown one', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      const q = (email: string) =>
        Object.assign(new StaffImportCheckEmailDto(), { email });
      expect(
        await controller.checkEmail(q('teacher-b@x.test'), user, req),
      ).toBeNull();
      expect(
        await controller.checkEmail(q('nobody@x.test'), user, req),
      ).toBeNull();
      expect(
        await controller.checkEmail(q('teacher-a@x.test'), user, req),
      ).toEqual({ id: 'teacher-a' });
    });

    it('check-employee-number: a school-B number answers like an unknown one', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      const q = (employeeNumber: string) =>
        Object.assign(new StaffImportCheckEmployeeNumberDto(), {
          employeeNumber,
        });
      expect(
        await controller.checkEmployeeNumber(q('NB'), user, req),
      ).toBeNull();
      expect(await controller.checkEmployeeNumber(q('NA'), user, req)).toEqual({
        id: 'staff-a',
      });
    });

    it('a tenant-2 principal reads nothing of tenant 1; no authority reads nothing', async () => {
      const c = as('admin-c', SCOPE_C);
      expect(await controller.getDepartments(c.user, c.req)).toEqual([]);
      expect(
        await controller.getImportedStaffWithoutAuth(c.user, c.req),
      ).toEqual([]);
      const none = as('admin-a', NO_AUTHORITY);
      expect(await controller.getDepartments(none.user, none.req)).toEqual([]);
      expect(await controller.getClasses(none.user, none.req)).toEqual([]);
      const nothing = as('admin-a');
      expect(
        await controller.getDepartments(nothing.user, nothing.req),
      ).toEqual([]);
    });

    it('a tenant-wide principal still sees every school of the tenant', async () => {
      const { user, req } = as('admin-a', TENANT_WIDE);
      const out = await controller.getDepartments(user, req);
      expect(out.map((d) => d.name).sort()).toEqual([
        'Maths',
        'Science',
        'Science',
      ]);
    });
  });

  describe('AZ-004 assign-hod', () => {
    it('refuses a school-B staff member and leaves department B untouched', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await expect(
        controller.assignHod(hodDto('Science', 'teacher-b'), user, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(row('departments', 'dept-b-science').head_of_department_id).toBe(
        'staff-b',
      );
      expect(tables.hod_assignments).toHaveLength(1);
      expect(tables.hod_assignments[0].end_date).toBeNull();
    });

    it('a department that exists only in school B answers like an unknown name', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      expect(
        await controller.assignHod(hodDto('Maths', 'teacher-a'), user, req),
      ).toBeNull();
      expect(
        await controller.assignHod(hodDto('Nope', 'teacher-a'), user, req),
      ).toBeNull();
      expect(
        row('departments', 'dept-b-maths').head_of_department_id,
      ).toBeNull();
      expect(tables.hod_assignments).toHaveLength(1);
    });

    it('same name in two schools: school A reaches only its own department', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      const out = await controller.assignHod(
        hodDto('Science', 'teacher-a'),
        user,
        req,
      );
      expect(out).not.toBeNull();
      expect(row('departments', 'dept-a-science').head_of_department_id).toBe(
        'staff-a',
      );
      expect(row('departments', 'dept-b-science').head_of_department_id).toBe(
        'staff-b',
      );
      expect(row('hod_assignments', 'ha-b').end_date).toBeNull();
    });

    it('a tenant-2 principal is refused', async () => {
      const { user, req } = as('admin-c', SCOPE_C);
      await expect(
        controller.assignHod(hodDto('Science', 'teacher-a'), user, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        row('departments', 'dept-a-science').head_of_department_id,
      ).toBeNull();
    });

    it('a tenant-wide principal resolves the department in the staff member school', async () => {
      const { user, req } = as('admin-a', TENANT_WIDE);
      await controller.assignHod(hodDto('Science', 'teacher-a'), user, req);
      expect(row('departments', 'dept-a-science').head_of_department_id).toBe(
        'staff-a',
      );
      expect(row('departments', 'dept-b-science').head_of_department_id).toBe(
        'staff-b',
      );
    });
  });

  describe('AZ-005 staff-record', () => {
    it('refuses to overwrite the HR row of a school-B employee', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await expect(
        controller.createStaffRecord(
          recordDto('teacher-b', 'HACKED'),
          user,
          req,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(row('staff', 'staff-b').staff_number).toBe('NB');
    });

    it.each(['learner-a', 'learner-b', 'admin-a'])(
      'refuses profile %s, which holds no active staff membership',
      async (profileId) => {
        const { user, req } = as('admin-a', SCOPE_A);
        const before = tables.staff.length;
        await expect(
          controller.createStaffRecord(recordDto(profileId), user, req),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(tables.staff).toHaveLength(before);
      },
    );

    it('refuses to create an HR row in school B for a staff-role profile of B', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await expect(
        controller.createStaffRecord(recordDto('role-only-b', 'NX'), user, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tables.staff.some((r) => r.user_id === 'role-only-b')).toBe(false);
    });

    it('refuses a staff row whose employment is not active', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await expect(
        controller.createStaffRecord(recordDto('gone-a', 'REHIRE'), user, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(row('staff', 'staff-gone-a').staff_number).toBe('NG');
    });

    it('updates the HR row of a staff member of the caller school', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await controller.createStaffRecord(
        recordDto('teacher-a', 'NA2'),
        user,
        req,
      );
      expect(row('staff', 'staff-a').staff_number).toBe('NA2');
    });

    it('creates the row, in the caller school, for a profile holding a staff role there', async () => {
      const { user, req } = as('admin-a', SCOPE_A);
      await controller.createStaffRecord(
        recordDto('role-only-a', 'NR'),
        user,
        req,
      );
      const created = tables.staff.find((r) => r.user_id === 'role-only-a');
      expect(created).toMatchObject({ organization_id: A, tenant_id: T1 });
    });

    it('a tenant-2 principal is refused', async () => {
      const { user, req } = as('admin-c', SCOPE_C);
      await expect(
        controller.createStaffRecord(recordDto('teacher-a', 'X'), user, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(row('staff', 'staff-a').staff_number).toBe('NA');
    });
  });
});
