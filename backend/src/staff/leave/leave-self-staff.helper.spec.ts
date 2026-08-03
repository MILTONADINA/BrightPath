import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Direct branch coverage for LeaveSelfStaffHelper.assertSelf (R6-22):
 *   - line 25: if (!staff)                                 → 404 vs found
 *   - line 28: user_id !== caller && profile_id !== caller → 403 vs self
 *     Both arms of the && are exercised:
 *       • match by user_id    (first arm false → short-circuit, passes)
 *       • match by profile_id (first arm true, second arm false → passes)
 *       • neither matches     (both arms true → 403)
 */
describe('LeaveSelfStaffHelper', () => {
  let helper: LeaveSelfStaffHelper;
  let prisma: { staff: { findFirst: jest.Mock } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaveSelfStaffHelper,
        {
          provide: PrismaService,
          useValue: { staff: { findFirst: jest.fn() } },
        },
      ],
    }).compile();

    helper = module.get<LeaveSelfStaffHelper>(LeaveSelfStaffHelper);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(helper).toBeDefined();
  });

  it('passes when the staff row is owned by the caller via user_id (first && arm false)', async () => {
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-1',
      user_id: 'u-self',
      profile_id: null,
    });

    await expect(
      helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
    ).resolves.toBeUndefined();

    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true, user_id: true, profile_id: true },
    });
  });

  it('passes when owned via profile_id (first && arm true, second arm false)', async () => {
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-1',
      user_id: 'someone-else',
      profile_id: 'u-self',
    });

    await expect(
      helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
    ).resolves.toBeUndefined();
  });

  it('throws NotFoundException when the staff row is missing or cross-tenant (line 25)', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);

    await expect(
      helper.assertSelf('staff-x', 'tenant-1', 'u-self'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws ForbiddenException when the row is in-tenant but not the caller (both && arms true)', async () => {
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-1',
      user_id: 'other-user',
      profile_id: 'other-profile',
    });

    await expect(
      helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  // =========================================================================
  // resolveSelfStaffId (R39-01) — sub -> staff PK for the self-service cancel.
  // staff_leave_requests.staff_id is staff.id, NOT the JWT sub, so the cancel
  // ownership filter must use the resolved PK or it always 404s for the owner.
  // =========================================================================
  describe('resolveSelfStaffId', () => {
    it('returns the staff PK for the caller matched by user_id, scoped to tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-pk-1' });

      await expect(
        helper.resolveSelfStaffId('u-self', 'tenant-1'),
      ).resolves.toBe('staff-pk-1');

      // OR-matched on user_id/profile_id, tenant-scoped, soft-delete aware
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [{ user_id: 'u-self' }, { profile_id: 'u-self' }],
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('returns the staff PK for a caller matched by profile_id', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-pk-2' });

      await expect(
        helper.resolveSelfStaffId('u-profile', 'tenant-1'),
      ).resolves.toBe('staff-pk-2');
    });

    it('throws NotFoundException when the sub maps to no staff row in-tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.resolveSelfStaffId('u-orphan', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // =========================================================================
  // assertManagerOrSelf (R77) — object-level authz for the per-staff leave READ
  // endpoints. Managers (admin/principal/hod) read any in-tenant staffId; every
  // other role is confined to its OWN resolved staff PK or it gets a 403.
  // =========================================================================
  describe('assertManagerOrSelf', () => {
    const reqWith = (roles: string[], sub = 'u-self') =>
      ({ userRoles: roles, user: { sub, tenant_id: 'tenant-1' } }) as any;

    it('lets a manager (admin) read ANY staffId without a self lookup', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'peer-staff' });
      await expect(
        helper.assertManagerOrSelf(reqWith(['admin']), 'peer-staff'),
      ).resolves.toBeUndefined();
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'peer-staff',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('lets a principal and a hod read any staffId (manager set)', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'peer-staff' });
      await expect(
        helper.assertManagerOrSelf(reqWith(['principal']), 'peer-staff'),
      ).resolves.toBeUndefined();
      await expect(
        helper.assertManagerOrSelf(reqWith(['hod']), 'peer-staff'),
      ).resolves.toBeUndefined();
      expect(prisma.staff.findFirst).toHaveBeenCalledTimes(2);
    });

    it('rejects a manager target that is missing, deleted, or outside the tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.assertManagerOrSelf(reqWith(['admin']), 'foreign-staff'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-staff',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('lets a non-manager (teacher) read their OWN resolved staff PK', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'own-staff' });
      await expect(
        helper.assertManagerOrSelf(reqWith(['teacher']), 'own-staff'),
      ).resolves.toBeUndefined();
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [{ user_id: 'u-self' }, { profile_id: 'u-self' }],
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('throws ForbiddenException when a teacher targets a PEER staffId', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'own-staff' });
      await expect(
        helper.assertManagerOrSelf(reqWith(['teacher']), 'peer-staff'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('confines a caller with no roles to self (empty userRoles)', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'own-staff' });
      await expect(
        helper.assertManagerOrSelf(
          { user: { sub: 'u-self', tenant_id: 'tenant-1' } } as any,
          'peer-staff',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // assertNotSelfApproval (R62) — segregation of duties on leave approve/reject.
  describe('assertNotSelfApproval', () => {
    it('blocks a non-top approver (HOD) acting on their OWN request', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      await expect(
        helper.assertNotSelfApproval('staff-1', 'tenant-1', 'u-hod', ['hod']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a non-top approver acting on someone ELSE’s request', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'approver-staff' });
      await expect(
        helper.assertNotSelfApproval('staff-1', 'tenant-1', 'u-hod', ['hod']),
      ).resolves.toBeUndefined();
    });

    it('exempts a top authority (ADMIN) even on their own request — no staff read', async () => {
      await helper.assertNotSelfApproval('staff-1', 'tenant-1', 'u-admin', [
        'admin',
      ]);
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('allows when the approver has no staff record (cannot be the owner)', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        helper.assertNotSelfApproval('staff-1', 'tenant-1', 'u-x', ['hod']),
      ).resolves.toBeUndefined();
    });
  });
});
