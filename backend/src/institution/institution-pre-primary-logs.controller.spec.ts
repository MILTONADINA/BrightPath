import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionPrePrimaryLogsController } from './institution-pre-primary-logs.controller';
import { PrePrimaryService } from './services/pre-primary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ROLE_HIERARCHY } from '../auth/app-roles';

const RANK_PROBE_ROLE = 'rank_probe_role';

describe('InstitutionPrePrimaryLogsController.getDailyActivityReports', () => {
  let controller: InstitutionPrePrimaryLogsController;
  const service = {
    getDailyReports: jest.fn().mockResolvedValue([]),
  };
  const reqFor = (roles: string[]) =>
    ({ user: { sub: 'user-1' }, authorizedRoles: roles }) as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionPrePrimaryLogsController],
      providers: [{ provide: PrePrimaryService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InstitutionPrePrimaryLogsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('rejects a lone parent caller that omits studentId', () => {
    expect(() =>
      controller.getDailyActivityReports(reqFor(['parent']), undefined),
    ).toThrow(BadRequestException);
    expect(service.getDailyReports).not.toHaveBeenCalled();
  });

  it('rank-only role (level >= 80, not in LEARNER_ROLES) is not learner-only', () => {
    ROLE_HIERARCHY[RANK_PROBE_ROLE] = 90;
    try {
      expect(() =>
        controller.getDailyActivityReports(
          reqFor([RANK_PROBE_ROLE]),
          undefined,
          '2026-11-07',
        ),
      ).not.toThrow();
      expect(service.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        undefined,
        '2026-11-07',
      );
    } finally {
      delete ROLE_HIERARCHY[RANK_PROBE_ROLE];
    }
  });
});
