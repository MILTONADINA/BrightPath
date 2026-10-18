import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * LeaveSelfStaffHelper proves who a leave endpoint acts for.
 *  - assertSelf (R6-22): a body-supplied staff_id is never trusted.
 *  - resolveSelfStaffId (R39-01): the JWT sub is NOT staff.id; resolve first.
 *  - assertManagerOrSelf (R77): per-staff reads are self, or a manager of the
 *    staff member's LEAF school (feature 43, ADR-006); anyone else is told the
 *    staff member does not exist.
 */
describe('LeaveSelfStaffHelper', () => {
  let helper: LeaveSelfStaffHelper;
  let prisma: {
    staff: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaveSelfStaffHelper,
        {
          provide: PrismaService,
          useValue: {
            staff: { findFirst: jest.fn() },
            user_roles: { findMany: jest.fn().mockResolvedValue([]) },
          },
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

  describe('assertSelf (R6-22)', () => {
    it('returns the row when the staff row is owned by the caller via user_id', async () => {
      const row = {
        id: 'staff-1',
        user_id: 'u-self',
        profile_id: null,
        organization_id: 'org-1',
      };
      prisma.staff.findFirst.mockResolvedValue(row);

      await expect(
        helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
      ).resolves.toEqual(row);

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
        select: {
          id: true,
          user_id: true,
          profile_id: true,
          organization_id: true,
        },
      });
    });

    it('accepts ownership via profile_id', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'someone-else',
        profile_id: 'u-self',
        organization_id: 'org-1',
      });

      await expect(
        helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
      ).resolves.toMatchObject({ id: 'staff-1' });
    });

    it('throws NotFoundException when the staff row is missing or cross-tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.assertSelf('staff-x', 'tenant-1', 'u-self'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws ForbiddenException when the row is in-tenant but not the caller', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'other-user',
        profile_id: 'other-profile',
        organization_id: 'org-1',
      });

      await expect(
        helper.assertSelf('staff-1', 'tenant-1', 'u-self'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('resolveSelfStaffId (R39-01)', () => {
    it('returns the staff PK for the caller matched by user_id or profile_id, scoped to tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-pk-1' });

      await expect(
        helper.resolveSelfStaffId('u-self', 'tenant-1'),
      ).resolves.toBe('staff-pk-1');

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [{ user_id: 'u-self' }, { profile_id: 'u-self' }],
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('findSelfStaffId is null (not an error) for a caller with no staff row', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.findSelfStaffId('u-admin', 'tenant-1'),
      ).resolves.toBeNull();
    });

    it('throws NotFoundException when the sub maps to no staff row in-tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.resolveSelfStaffId('u-orphan', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('organizationOfStaff and userIdOfStaff', () => {
    it('return the leaf school and the auth user of an in-tenant staff member', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        organization_id: 'org-1',
        user_id: 'u-1',
      });

      await expect(helper.organizationOfStaff('s1', 'tenant-1')).resolves.toBe(
        'org-1',
      );
      await expect(helper.userIdOfStaff('s1', 'tenant-1')).resolves.toBe('u-1');
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
        select: { organization_id: true },
      });
    });

    it('never resolve a soft-deleted staff member: both reads carry deleted_at: null', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.organizationOfStaff('s1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        helper.userIdOfStaff('s1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      for (const [query] of prisma.staff.findFirst.mock.calls) {
        expect(query.where).toEqual({
          id: 's1',
          tenant_id: 'tenant-1',
          deleted_at: null,
        });
      }
    });

    it('answer a missing staff member with NotFoundException', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.organizationOfStaff('s1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        helper.userIdOfStaff('s1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('managedScope and assertScope', () => {
    const grants = (...rows: Array<[string, string | null]>) =>
      prisma.user_roles.findMany.mockResolvedValue(
        rows.map(([role, organization_id]) => ({ role, organization_id })),
      );

    it('collects the leaves where a manager role is held; a NULL-scope row grants no leaf', async () => {
      grants(['hod', 'org-1'], ['teacher', 'org-2'], ['principal', null]);

      await expect(helper.managedScope('tenant-1', 'u-1')).resolves.toEqual({
        leaves: ['org-1'],
      });
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'u-1',
          tenant_id: 'tenant-1',
          organization_id: { not: null },
          role: {
            in: [
              'admin',
              'principal',
              'owner',
              'org_admin',
              'deputy_principal',
              'hod',
              'hod_tvet',
              'department_chair',
              'dean',
              'school_admin',
              'school_owner',
              'head_of_department',
              'headmaster',
              'headmistress',
              'head_teacher',
            ],
            mode: 'insensitive',
          },
        },
        select: { role: true, organization_id: true },
      });
    });

    it('ignores roles outside the allowed set and unknown role names', async () => {
      grants(['teacher', 'org-1'], ['not-a-role', 'org-1']);

      await expect(helper.managedScope('tenant-1', 'u-1')).resolves.toEqual({
        leaves: [],
      });
    });

    it('assertScope passes for the leaf the caller manages', async () => {
      grants(['hod', 'org-1']);
      await expect(
        helper.assertScope('tenant-1', 'u-1', 'org-1'),
      ).resolves.toBeUndefined();
    });

    it('assertScope never lets a NULL-scope grant (ADR-006 s5) pass for any leaf, even with an allowed role', async () => {
      grants(['principal', null], ['admin', null]);
      for (const leaf of ['org-1', 'org-9', null]) {
        await expect(
          helper.assertScope('tenant-1', 'u-1', leaf),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
          helper.assertScope('tenant-1', 'u-1', leaf, ['admin']),
        ).rejects.toBeInstanceOf(NotFoundException);
      }
    });

    it("answers another leaf's manager exactly like a missing record", async () => {
      grants(['hod', 'org-1']);
      await expect(
        helper.assertScope('tenant-1', 'u-1', 'org-2'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('never treats an unknown leaf (null) as a wildcard for a leaf-only manager', async () => {
      grants(['hod', 'org-1']);
      await expect(
        helper.assertScope('tenant-1', 'u-1', null),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('honours a narrower allowed set (HR only)', async () => {
      grants(['hod', 'org-1']);
      await expect(
        helper.assertScope('tenant-1', 'u-1', 'org-1', ['admin']),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assertManagerOrSelf (R77)', () => {
    const actor = { tenantId: 'tenant-1', userId: 'u-self' };
    /** staff.findFirst is called for the TARGET first, then for the caller. */
    const staffRows = (target: unknown, own: unknown) =>
      prisma.staff.findFirst
        .mockResolvedValueOnce(target)
        .mockResolvedValueOnce(own);

    it('lets a manager of the staff member leaf read that staff member', async () => {
      staffRows({ id: 'peer', organization_id: 'org-1' }, null);
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'org-1' },
      ]);

      await expect(helper.assertManagerOrSelf(actor, 'peer')).resolves.toBe(
        'org-1',
      );
      expect(prisma.staff.findFirst).toHaveBeenNthCalledWith(1, {
        where: { id: 'peer', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true, organization_id: true },
      });
    });

    it('lets a non-manager read their OWN resolved staff PK', async () => {
      staffRows(
        { id: 'own-staff', organization_id: 'org-1' },
        { id: 'own-staff' },
      );

      await expect(
        helper.assertManagerOrSelf(actor, 'own-staff'),
      ).resolves.toBe('org-1');
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('tells a teacher targeting a PEER that the staff member does not exist', async () => {
      staffRows(
        { id: 'peer-staff', organization_id: 'org-1' },
        { id: 'own-staff' },
      );
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'org-1' },
      ]);

      await expect(
        helper.assertManagerOrSelf(actor, 'peer-staff'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("tells another leaf's manager that the staff member does not exist", async () => {
      staffRows({ id: 'peer', organization_id: 'org-2' }, null);
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'org-1' },
      ]);

      await expect(
        helper.assertManagerOrSelf(actor, 'peer'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a target that is missing, deleted or outside the tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        helper.assertManagerOrSelf(actor, 'foreign-staff'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('confines a caller with no roles and no staff row', async () => {
      staffRows({ id: 'peer', organization_id: 'org-1' }, null);

      await expect(
        helper.assertManagerOrSelf(actor, 'peer'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
