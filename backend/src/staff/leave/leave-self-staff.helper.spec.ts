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
});
