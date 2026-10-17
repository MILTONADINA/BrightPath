import { Test, TestingModule } from '@nestjs/testing';
import { ParentsProfileController } from './parents-profile.controller';
import { ParentsProfileService } from './parents-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from '../auth/relationship-authorized-organization.decorator';

describe('ParentsProfileController', () => {
  let controller: ParentsProfileController;

  const profile = {
    getStudentClassInfo: jest.fn(),
    getSchoolPrincipal: jest.fn(),
  };
  const prisma = {
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    guardians: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    student_enrollments: { findFirst: jest.fn() },
    timetable_entries: { findFirst: jest.fn() },
  };
  const req = {
    user: { tenant_id: 't-1', sub: 'u-1' },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: 'org-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-1' },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ParentsProfileController],
      providers: [
        { provide: ParentsProfileService, useValue: profile },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(ParentsProfileController);
  });

  afterEach(() => jest.clearAllMocks());

  it('class-info forwards the caller tenant + studentId', async () => {
    profile.getStudentClassInfo.mockResolvedValue({ className: '5A' });
    const res = await controller.getStudentClassInfo('stu-1', req);
    expect(res).toEqual({ className: '5A' });
    expect(profile.getStudentClassInfo).toHaveBeenCalledWith('t-1', 'stu-1');
  });

  it('principal forwards the caller tenant + organizationId', async () => {
    profile.getSchoolPrincipal.mockResolvedValue({ id: 'p-1', name: 'Head' });
    const res = await controller.getSchoolPrincipal('org-1', req);
    expect(res).toEqual({ id: 'p-1', name: 'Head' });
    expect(profile.getSchoolPrincipal).toHaveBeenCalledWith('t-1', 'org-1');
    expect(
      Reflect.getMetadata(
        RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
        controller.getSchoolPrincipal,
      ),
    ).toEqual(['organizationId']);
  });

  it('fails closed when the tenant identity is missing', async () => {
    await expect(
      controller.getStudentClassInfo('stu-1', {
        user: {},
      } as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(profile.getStudentClassInfo).not.toHaveBeenCalled();
  });
});
