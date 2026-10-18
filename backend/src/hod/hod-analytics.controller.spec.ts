import { Test, TestingModule } from '@nestjs/testing';
import { HodAnalyticsController } from './hod-analytics.controller';
import { HodAnalyticsService } from './hod-analytics.service';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

const DEPT = '11111111-1111-1111-1111-111111111111';
const HOD_ROWS = [{ role: 'hod', organization_id: 'organization-1' }];

describe('HodAnalyticsController', () => {
  let controller: HodAnalyticsController;

  const analytics = {
    coursesDetailed: jest.fn().mockResolvedValue(['detailed']),
    coursesList: jest.fn().mockResolvedValue(['list']),
    coverage: jest.fn().mockResolvedValue(['coverage']),
  };
  const staff = {
    assignments: jest.fn().mockResolvedValue(['assign']),
    delegationOptions: jest.fn().mockResolvedValue(['options']),
    members: jest.fn().mockResolvedValue(['members']),
  };

  const req = {
    user: { sub: 'user-1' },
    userRoles: ['hod'],
    authorizedRoleRows: HOD_ROWS,
  } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HodAnalyticsController],
      providers: [
        { provide: HodAnalyticsService, useValue: analytics },
        { provide: HodDepartmentStaffService, useValue: staff },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(HodAnalyticsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => expect(controller).toBeDefined());

  it('coursesDetailed delegates with sub, id, roles', async () => {
    await expect(controller.coursesDetailed(DEPT, req)).resolves.toEqual([
      'detailed',
    ]);
    expect(analytics.coursesDetailed).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });

  it('coursesList delegates with sub, id, roles', async () => {
    await expect(controller.coursesList(DEPT, req)).resolves.toEqual(['list']);
    expect(analytics.coursesList).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });

  it('coverage delegates with sub, id, roles', async () => {
    await expect(controller.coverage(DEPT, req)).resolves.toEqual(['coverage']);
    expect(analytics.coverage).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });

  it('staffAssignments delegates with sub, id, roles', async () => {
    await expect(controller.staffAssignments(DEPT, req)).resolves.toEqual([
      'assign',
    ]);
    expect(staff.assignments).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });

  it('delegationOptions delegates with sub, id, roles', async () => {
    await expect(controller.delegationOptions(DEPT, req)).resolves.toEqual([
      'options',
    ]);
    expect(staff.delegationOptions).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });

  it('staffMembers delegates with sub, id, roles', async () => {
    await expect(controller.staffMembers(DEPT, req)).resolves.toEqual([
      'members',
    ]);
    expect(staff.members).toHaveBeenCalledWith(
      'user-1',
      DEPT,
      ['hod'],
      HOD_ROWS,
    );
  });
});
