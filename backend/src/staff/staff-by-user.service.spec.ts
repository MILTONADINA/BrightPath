import { Test, TestingModule } from '@nestjs/testing';
import { StaffByUserService } from './staff-by-user.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StaffByUserService', () => {
  let service: StaffByUserService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffByUserService,
        {
          provide: PrismaService,
          useValue: { staff: { findFirst: jest.fn() } },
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
      where: {
        tenant_id: 't-1',
        deleted_at: null,
        OR: [{ user_id: 'u-1' }, { profile_id: 'u-1' }],
      },
      include: { profiles: true },
    });
  });

  it('returns null when no staff record is found', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await service.findByUserId('u-1', 't-1')).toBeNull();
  });
});
