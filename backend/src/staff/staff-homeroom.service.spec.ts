import { Test, TestingModule } from '@nestjs/testing';
import { StaffHomeroomService } from './staff-homeroom.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StaffHomeroomService', () => {
  let service: StaffHomeroomService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffHomeroomService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            classes: { findFirst: jest.fn() },
            staff: { findFirst: jest.fn() },
          },
        },
      ],
    }).compile();

    service = module.get(StaffHomeroomService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });

  it('returns false and never touches classes when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1')).toEqual({
      isHomeroomTeacher: false,
    });
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the class lookup by tenant', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: null });
    await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1');
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: 't-1' },
      select: { class_teacher_id: true },
    });
  });

  it('returns false when the class has no homeroom teacher', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: null });
    expect(await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1')).toEqual({
      isHomeroomTeacher: false,
    });
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('returns false when the class row is missing entirely', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue(null);
    expect(await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1')).toEqual({
      isHomeroomTeacher: false,
    });
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the staff lookup by tenant + deleted_at:null and the teacher id', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue(null);
    await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1');
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { id: 'staff-9', tenant_id: 't-1', deleted_at: null },
      select: { id: true, user_id: true, profile_id: true },
    });
  });

  it('returns false when the teacher staff row is not found (soft-deleted/x-tenant)', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1')).toEqual({
      isHomeroomTeacher: false,
    });
  });

  it('matches on staff.id', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-9',
      user_id: 'user-9',
      profile_id: 'prof-9',
    });
    expect(await service.isHomeroomTeacher('u-1', 'staff-9', 'c-1')).toEqual({
      isHomeroomTeacher: true,
    });
  });

  it('matches on user_id when the target is a user id', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-9',
      user_id: 'user-9',
      profile_id: 'prof-9',
    });
    expect(await service.isHomeroomTeacher('u-1', 'user-9', 'c-1')).toEqual({
      isHomeroomTeacher: true,
    });
  });

  it('matches on profile_id when the target is a profile id', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-9',
      user_id: 'user-9',
      profile_id: 'prof-9',
    });
    expect(await service.isHomeroomTeacher('u-1', 'prof-9', 'c-1')).toEqual({
      isHomeroomTeacher: true,
    });
  });

  it('returns false when the target matches none of id/user_id/profile_id', async () => {
    withTenant();
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: 'staff-9' });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-9',
      user_id: 'user-9',
      profile_id: 'prof-9',
    });
    expect(
      await service.isHomeroomTeacher('u-1', 'someone-else', 'c-1'),
    ).toEqual({ isHomeroomTeacher: false });
  });
});
