import { Test, TestingModule } from '@nestjs/testing';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const DEPT = '11111111-1111-1111-1111-111111111111';
const ADMIN = ['admin'];
const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

describe('HodDepartmentStaffService', () => {
  let service: HodDepartmentStaffService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    departments: { findFirst: jest.Mock };
    staff: { findMany: jest.Mock };
    staff_subject_assignments: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      departments: {
        findFirst: jest.fn().mockResolvedValue({
          name: 'Science',
          organization_id: null,
          head_of_department_id: null,
        }),
      },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HodDepartmentStaffService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(HodDepartmentStaffService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- assignments ------------------------------------------------------
  it('assignments returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.assignments(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
    expect(prisma.staff.findMany).not.toHaveBeenCalled();
  });

  it('assignments returns [] when the department does not exist', async () => {
    prisma.departments.findFirst.mockResolvedValueOnce(null);
    expect(await service.assignments(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
  });

  it('assignments scopes by tenant+department and dedupes course names', async () => {
    prisma.staff.findMany.mockResolvedValueOnce([
      {
        id: 'st1',
        profiles: { full_name: 'Ada Lovelace', email: 'ada@x.io' },
      },
      {
        id: 'st2',
        profiles: null,
      },
    ]);
    prisma.staff_subject_assignments.findMany.mockResolvedValueOnce([
      {
        id: 'a1',
        staff_id: 'st1',
        created_at: new Date('2026-01-01T00:00:00Z'),
        subjects: { name: 'Physics' },
      },
      {
        id: 'a2',
        staff_id: 'st1',
        created_at: new Date('2026-01-02T00:00:00Z'),
        subjects: { name: 'Physics' },
      },
      {
        id: 'a3',
        staff_id: 'st1',
        created_at: new Date('2026-01-03T00:00:00Z'),
        subjects: { name: 'Maths' },
      },
    ]);
    const res = await service.assignments(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Was `department: 'Science'` (name only). staff-core.service.ts writes
        // the department UUID, so the name-only predicate returned an empty
        // assignment list for every API-created staff member.
        where: {
          tenant_id: T,
          deleted_at: null,
          department: { in: [DEPT, 'Science'] },
        },
      }),
    );
    expect(res).toEqual([
      {
        id: 'st1',
        name: 'Ada Lovelace',
        email: 'ada@x.io',
        courses: ['Physics', 'Maths'],
      },
      { id: 'st2', name: '', email: '', courses: [] },
    ]);
  });

  it('INV-TRUTH-004 exhausts assignment pages before de-duplicating courses', async () => {
    const repeated = Array.from({ length: 1000 }, (_, index) => ({
      id: `a-${String(index).padStart(4, '0')}`,
      staff_id: 'st1',
      created_at: new Date('2026-01-01T00:00:00Z'),
      subjects: { name: 'Physics' },
    }));
    const lateCourse = {
      id: 'a-1000',
      staff_id: 'st1',
      created_at: new Date('2026-01-02T00:00:00Z'),
      subjects: { name: 'Maths' },
    };
    prisma.staff.findMany.mockImplementationOnce((args) => [
      {
        id: 'st1',
        profiles: { full_name: 'Ada', email: 'ada@x.io' },
        ...(args.select.staffSubjectAssignments
          ? { staffSubjectAssignments: repeated.slice(0, 1000) }
          : {}),
      },
    ]);
    prisma.staff_subject_assignments.findMany
      .mockResolvedValueOnce([...repeated, lateCourse])
      .mockResolvedValueOnce([lateCourse]);

    await expect(
      service.assignments(U, DEPT, ADMIN, ADMIN_ROWS),
    ).resolves.toEqual([
      {
        id: 'st1',
        name: 'Ada',
        email: 'ada@x.io',
        courses: ['Physics', 'Maths'],
      },
    ]);
    expect(prisma.staff_subject_assignments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'a-1000' }, skip: 0 }),
    );
  });

  // ---- delegationOptions ------------------------------------------------
  it('delegationOptions returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.delegationOptions(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual(
      [],
    );
  });

  it('delegationOptions maps user_id + profile, filling missing fields', async () => {
    prisma.staff.findMany.mockResolvedValueOnce([
      { user_id: 'u-a', profiles: { full_name: 'Ada', email: 'ada@x.io' } },
      { user_id: 'u-b', profiles: null },
    ]);
    expect(await service.delegationOptions(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual(
      [
        { user_id: 'u-a', profiles: { full_name: 'Ada', email: 'ada@x.io' } },
        { user_id: 'u-b', profiles: { full_name: '', email: '' } },
      ],
    );
  });

  it('delegationOptions matches staff stored by department UUID as well as by name', async () => {
    // Regression: with a name-only predicate the delegate picker was always
    // empty for API-created staff, making delegation unusable.
    await service.delegationOptions(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          deleted_at: null,
          department: { in: [DEPT, 'Science'] },
        },
      }),
    );
  });

  // ---- members ----------------------------------------------------------
  it('members returns [] when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.members(U, DEPT, ADMIN, ADMIN_ROWS)).toEqual([]);
  });

  it('members builds the nested card shape with hire_date ISO + fallbacks', async () => {
    const hire = new Date('2021-09-01T00:00:00.000Z');
    prisma.staff.findMany.mockResolvedValueOnce([
      {
        id: 'st1',
        staff_number: 'EMP-1',
        hire_date: hire,
        user_id: 'u-a',
        profiles: {
          id: 'p-a',
          full_name: 'Ada',
          email: 'ada@x.io',
          phone: '+254700',
          avatar_url: 'http://img',
        },
      },
      {
        id: 'st2',
        staff_number: null,
        hire_date: null,
        user_id: 'u-b',
        profiles: null,
      },
    ]);
    const res = await service.members(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(res[0]).toEqual({
      is_primary: true,
      staff: {
        id: 'st1',
        employee_number: 'EMP-1',
        hire_date: hire.toISOString(),
        profile: {
          id: 'p-a',
          full_name: 'Ada',
          email: 'ada@x.io',
          phone: '+254700',
          avatar_url: 'http://img',
        },
      },
    });
    expect(res[1]).toEqual({
      is_primary: true,
      staff: {
        id: 'st2',
        employee_number: undefined,
        hire_date: undefined,
        profile: {
          id: 'u-b',
          full_name: '',
          email: undefined,
          phone: undefined,
          avatar_url: undefined,
        },
      },
    });
  });

  it('members matches staff stored by department UUID as well as by name', async () => {
    await service.members(U, DEPT, ADMIN, ADMIN_ROWS);
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          deleted_at: null,
          department: { in: [DEPT, 'Science'] },
        },
      }),
    );
  });
});
