import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StaffCoreCrudService', () => {
  let service: StaffCoreCrudService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffCoreCrudService,
        {
          provide: PrismaService,
          useValue: {
            staff: {
              count: jest.fn().mockResolvedValue(0),
              findMany: jest.fn().mockResolvedValue([]),
              findFirst: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
              deleteMany: jest.fn(),
              delete: jest.fn(),
            },
            // getStats derives the teaching set from subject_assignments.
            subject_assignments: {
              findMany: jest.fn().mockResolvedValue([]),
            },
          },
        },
      ],
    }).compile();

    service = module.get(StaffCoreCrudService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('remove (soft-delete)', () => {
    it('tombstones the row by setting deleted_at and never hard-deletes', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1');

      // Regression: a HARD delete would cascade-wipe dependent HR/payroll rows.
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
      expect(prisma.staff.delete).not.toHaveBeenCalled();

      expect(prisma.staff.updateMany).toHaveBeenCalledTimes(1);
      const arg = prisma.staff.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'staff-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
      expect(arg.data.deleted_at).toBeInstanceOf(Date);
    });

    it('resolves the target with a tenant-scoped, not-already-deleted findFirst', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1');

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      });
    });

    it('throws (no existence leak) when the staff row is missing or already deleted', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(service.remove('staff-x', 't-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('reads filter out soft-deleted rows', () => {
    it('findOne scopes by tenant and deleted_at: null', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await service.findOne('staff-1', 't-1');

      const arg = prisma.staff.findFirst.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'staff-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
      // The users relation must be a secret-stripped SELECT, never a raw include.
      expect(arg.include.users.select).toBeDefined();
      expect(arg.include.users.select.password_hash).toBeUndefined();
      expect(arg.include.users.select.two_factor_secret).toBeUndefined();
      expect(arg.include.users.select.settings).toBeUndefined();
      expect(arg.include.users.select.email).toBe(true);
    });

    it('findAll excludes soft-deleted staff from the list and count', async () => {
      await service.findAll({ tenantId: 't-1', page: 1, limit: 50 });

      const findManyWhere = prisma.staff.findMany.mock.calls[0][0].where;
      expect(findManyWhere).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
      });
      const countWhere = prisma.staff.count.mock.calls[0][0].where;
      expect(countWhere).toMatchObject({ tenant_id: 't-1', deleted_at: null });
    });

    it('findAll never projects user credentials (no password_hash / two_factor_secret / settings)', async () => {
      await service.findAll({ tenantId: 't-1', page: 1, limit: 50 });

      const userSel =
        prisma.staff.findMany.mock.calls[0][0].include.users.select;
      // A bare `include: { users: true }` would serialise every staff member's
      // bcrypt hash + TOTP secret to GET /staff — the SELECT is the guarantee.
      expect(userSel).toBeDefined();
      expect(userSel.password_hash).toBeUndefined();
      expect(userSel.two_factor_secret).toBeUndefined();
      expect(userSel.settings).toBeUndefined();
      expect(userSel.email).toBe(true);
    });

    it('getStats counts only non-deleted staff', async () => {
      await service.getStats('t-1');

      // Every count() call must carry the deleted_at: null base filter.
      for (const call of prisma.staff.count.mock.calls) {
        expect(call[0].where).toMatchObject({
          tenant_id: 't-1',
          deleted_at: null,
        });
      }
    });
  });

  describe('update', () => {
    it('rejects updating a soft-deleted or cross-tenant row', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update('staff-1', 't-1', { designation: 'HOD' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.staff.update).not.toHaveBeenCalled();
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      });
    });

    it('updates the row when it exists (found arm)', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.update.mockResolvedValue({
        id: 'staff-1',
        designation: 'HOD',
      });

      const result = await service.update('staff-1', 't-1', {
        designation: 'HOD',
      });

      expect(result.designation).toBe('HOD');
      const arg = prisma.staff.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'staff-1' });
      expect(arg.data.designation).toBe('HOD');
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('maps the REAL staff columns the portal edits through to prisma (no phantom profile fields)', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.update.mockResolvedValue({ id: 'staff-1' });

      await service.update('staff-1', 't-1', {
        designation: 'Senior Teacher',
        employee_type: 'part_time',
        department: 'Science',
        salary: 85000,
        national_id: '12345678',
        bank_account_number: '0011223344',
        tax_pin: 'A001',
        employment_status: 'active',
      });

      const data = prisma.staff.update.mock.calls[0][0].data;
      expect(data).toMatchObject({
        designation: 'Senior Teacher',
        employee_type: 'part_time',
        department: 'Science',
        salary: 85000,
        national_id: '12345678',
        bank_account_number: '0011223344',
        tax_pin: 'A001',
        employment_status: 'active',
      });
      // The old phantom (profile-only) fields must NOT reach the staff table.
      expect(data.first_name).toBeUndefined();
      expect(data.last_name).toBeUndefined();
      expect(data.email).toBeUndefined();
      expect(data.job_title).toBeUndefined();
      expect(data.department_id).toBeUndefined();
      expect(data.is_teaching_staff).toBeUndefined();
      expect(data.date_of_joining).toBeUndefined();
    });

    it('coerces ISO date strings to Date for the soft-delete (terminate) write', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      prisma.staff.update.mockResolvedValue({ id: 'staff-1' });

      await service.update('staff-1', 't-1', {
        employment_status: 'terminated',
        termination_date: '2026-06-16T00:00:00.000Z',
      });

      const data = prisma.staff.update.mock.calls[0][0].data;
      expect(data.employment_status).toBe('terminated');
      expect(data.termination_date).toBeInstanceOf(Date);
      expect((data.termination_date as Date).toISOString()).toBe(
        '2026-06-16T00:00:00.000Z',
      );
    });
  });

  describe('findAll filter branches', () => {
    it('omits every optional filter from the where clause when none are supplied (all if-arms false)', async () => {
      await service.findAll({ tenantId: 't-1' });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where).toEqual({ tenant_id: 't-1', deleted_at: null });
      expect(where.organization_id).toBeUndefined();
      expect(where.employee_type).toBeUndefined();
      expect(where.employment_status).toBeUndefined();
      expect(where.department).toBeUndefined();
      expect(where.OR).toBeUndefined();
    });

    it('applies organizationId, employmentType, employmentStatus and department filters (truthy arms)', async () => {
      await service.findAll({
        tenantId: 't-1',
        organizationId: 'org-1',
        employmentType: 'full_time',
        employmentStatus: 'active',
        department: 'Science',
      });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: 'org-1',
        employee_type: 'full_time',
        employment_status: 'active',
        department: 'Science',
      });
    });

    it('builds a case-insensitive OR search across staff_number, designation and full_name (search arm)', async () => {
      await service.findAll({ tenantId: 't-1', search: 'ada' });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        { staff_number: { contains: 'ada', mode: 'insensitive' } },
        { designation: { contains: 'ada', mode: 'insensitive' } },
        {
          profiles: { full_name: { contains: 'ada', mode: 'insensitive' } },
        },
      ]);
    });

    it('filters user_id to the subject-assignment teachers when isTeachingStaff=true', async () => {
      prisma.subject_assignments.findMany.mockResolvedValueOnce([
        { teacher_user_id: 'u-1' },
        { teacher_user_id: 'u-2' },
      ]);

      await service.findAll({ tenantId: 't-1', isTeachingStaff: true });

      expect(prisma.subject_assignments.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't-1' },
        select: { teacher_user_id: true },
        distinct: ['teacher_user_id'],
        take: 1000,
      });
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.user_id).toEqual({ in: ['u-1', 'u-2'] });
    });

    it('excludes the subject-assignment teachers when isTeachingStaff=false', async () => {
      prisma.subject_assignments.findMany.mockResolvedValueOnce([
        { teacher_user_id: 'u-1' },
      ]);

      await service.findAll({ tenantId: 't-1', isTeachingStaff: false });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.user_id).toEqual({ notIn: ['u-1'] });
    });

    it('leaves user_id unconstrained when isTeachingStaff is undefined', async () => {
      await service.findAll({ tenantId: 't-1' });

      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.user_id).toBeUndefined();
    });

    it('paginates using the supplied page/limit (skip = (page-1)*limit)', async () => {
      await service.findAll({ tenantId: 't-1', page: 3, limit: 20 });

      const call = prisma.staff.findMany.mock.calls[0][0];
      expect(call.take).toBe(20);
      expect(call.skip).toBe(40);
    });

    it('defaults page=1 and limit=50 when omitted (default-param arms)', async () => {
      const result = await service.findAll({ tenantId: 't-1' });

      const call = prisma.staff.findMany.mock.calls[0][0];
      expect(call.take).toBe(50);
      expect(call.skip).toBe(0);
      expect(result.meta).toEqual({ total: 0, page: 1, limit: 50 });
    });
  });

  describe('getStats derived counts', () => {
    it('derives nonTeaching from total minus teaching across the parallel counts', async () => {
      // total, active, onLeave, teaching, fullTime, partTime, contract
      prisma.staff.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(7) // active
        .mockResolvedValueOnce(1) // onLeave
        .mockResolvedValueOnce(4) // teaching
        .mockResolvedValueOnce(6) // fullTime
        .mockResolvedValueOnce(3) // partTime
        .mockResolvedValueOnce(1); // contract

      const stats = await service.getStats('t-1');

      expect(stats).toEqual({
        total: 10,
        active: 7,
        onLeave: 1,
        teaching: 4,
        nonTeaching: 6,
        fullTime: 6,
        partTime: 3,
        contract: 1,
      });
    });
  });

  describe('findOne returns the row', () => {
    it('returns the resolved staff record', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });

      const result = await service.findOne('staff-1', 't-1');

      expect(result).toEqual({ id: 'staff-1' });
    });
  });
});
