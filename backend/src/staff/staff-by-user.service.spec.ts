import { Test, TestingModule } from '@nestjs/testing';
import { StaffByUserService } from './staff-by-user.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  STAFF_DIRECTORY_PROFILE_SELECT,
  STAFF_DIRECTORY_SELECT,
} from './staff-directory-select';

describe('StaffByUserService', () => {
  let service: StaffByUserService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffByUserService,
        {
          provide: PrismaService,
          useValue: {
            staff: {
              findFirst: jest.fn(),
              findMany: jest.fn().mockResolvedValue([]),
            },
            subject_assignments: {
              findMany: jest
                .fn()
                .mockResolvedValue([{ teacher_user_id: 'u-teach' }]),
            },
          },
        },
      ],
    }).compile();

    service = module.get(StaffByUserService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns null when userId is empty without a DB lookup', async () => {
    expect(await service.findByUserId('', 't-1')).toBeNull();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when caller tenant is empty without a DB lookup', async () => {
    expect(await service.findByUserId('u-1', '')).toBeNull();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('returns the staff record scoped by tenant and matching user_id/profile_id', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    const result = await service.findByUserId('u-1', 't-1');
    expect(result).toEqual({ id: 'staff-1' });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 't-1',
        deleted_at: null,
        users: { is: { tenant_id: 't-1' } },
        OR: [{ user_id: 'u-1' }, { profile_id: 'u-1' }],
      }),
      // FR-017: the shared minimized directory projection (designation is
      // an HR column outside the section 5 staff-account class).
      select: STAFF_DIRECTORY_SELECT,
    });
    const select = prisma.staff.findFirst.mock.calls[0][0].select;
    expect(select).toMatchObject({ id: true, staff_number: true });
    expect(select.designation).toBeUndefined();
  });

  it('PII clamp: never selects salary / national_id / bank / tax_pin', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    await service.findByUserId('u-1', 't-1');
    const arg = prisma.staff.findFirst.mock.calls[0][0];
    // The whole-row `include` leak is gone; a clamped `select` is used.
    expect(arg.include).toBeUndefined();
    expect(arg.select).toBeDefined();
    for (const sensitive of [
      'salary',
      'national_id',
      'bank_name',
      'bank_account_number',
      'bank_branch',
      'tax_pin',
      'nssf_number',
      'nhif_number',
      'date_of_birth',
      'address',
      'emergency_contact_name',
      'emergency_contact_phone',
      'phone_secondary',
    ]) {
      expect(arg.select[sensitive]).toBeUndefined();
    }
    // The relation projection must also stay minimal (no full profiles row).
    expect(arg.select.profiles).toEqual({
      select: STAFF_DIRECTORY_PROFILE_SELECT,
    });
    expect(Object.keys(arg.select.profiles.select).sort()).toEqual([
      'avatar_url',
      'email',
      'full_name',
      'id',
      'organization_id',
      'status',
      'tenant_id',
    ]);
  });

  it('returns null when no staff record is found', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await service.findByUserId('u-1', 't-1')).toBeNull();
  });

  describe('listTeachers', () => {
    it('returns [] when tenant is empty without a DB lookup', async () => {
      expect(await service.listTeachers('')).toEqual([]);
      expect(prisma.staff.findMany).not.toHaveBeenCalled();
    });

    it('qualifies teaching staff through tenant-scoped subject assignments', async () => {
      prisma.staff.findMany.mockResolvedValue([]);
      await service.listTeachers('t-1');
      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const arg = prisma.staff.findMany.mock.calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          tenant_id: 't-1',
          deleted_at: null,
          users: {
            is: {
              tenant_id: 't-1',
              subject_assignments: { some: { tenant_id: 't-1' } },
            },
          },
        }),
      );
      expect(arg.where.AND).toBeDefined();
      expect(arg.take).toBe(100);
    });

    it('returns [] when no staff have subject assignments', async () => {
      expect(await service.listTeachers('t-1')).toEqual([]);
      expect(prisma.staff.findMany).toHaveBeenCalled();
    });

    it('INV-TRUTH-004 caps final teachers rather than duplicate assignments', async () => {
      prisma.subject_assignments.findMany.mockResolvedValue(
        Array.from({ length: 500 }, () => ({ teacher_user_id: 'u-1' })),
      );
      prisma.staff.findMany.mockImplementation(async (args) =>
        args.where.users
          ? [
              {
                user_id: 'u-after-cap',
                profile_id: null,
                profiles: { full_name: 'Late Teacher' },
              },
            ]
          : [],
      );

      const result = await service.listTeachers('t-1');

      expect(result).toEqual([
        { id: 'u-after-cap', full_name: 'Late Teacher' },
      ]);
    });

    it('maps id to the AUTH USER id (user_id), not the staff record id', async () => {
      prisma.staff.findMany.mockResolvedValue([
        {
          user_id: 'user-9',
          profile_id: 'prof-9',
          profiles: { full_name: 'Ada Teacher' },
        },
      ]);
      const result = await service.listTeachers('t-1');
      expect(result).toEqual([{ id: 'user-9', full_name: 'Ada Teacher' }]);
    });

    it('falls back to profile_id when user_id is null and drops idless rows', async () => {
      prisma.staff.findMany.mockResolvedValue([
        { user_id: null, profile_id: 'prof-1', profiles: { full_name: 'B' } },
        { user_id: null, profile_id: null, profiles: { full_name: 'Ghost' } },
        { user_id: 'u-2', profile_id: null, profiles: null },
      ]);
      const result = await service.listTeachers('t-1');
      expect(result).toEqual([
        { id: 'prof-1', full_name: 'B' },
        { id: 'u-2', full_name: 'Unnamed' },
      ]);
    });
  });
});
