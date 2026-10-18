import { Test } from '@nestjs/testing';
import { APP_ROLES } from '../auth/app-roles';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { JobResultController } from './job-result.controller';
import { JobResultService } from './job-result.service';

describe('JobResultController', () => {
  const getReportResult = jest.fn();
  let controller: JobResultController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [JobResultController],
      providers: [{ provide: JobResultService, useValue: { getReportResult } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(JobResultController);
  });

  it('returns the tenant-scoped job result unchanged', async () => {
    const tagged = {
      jobId: '2a75ad8c-d333-4ec8-85c3-c100911d987f',
      status: 'completed',
      result: { count: 0, urls: [], files: [] },
      error: null,
    };
    getReportResult.mockResolvedValue(tagged);
    const request = {
      user: { sub: 'user-r101', tenant_id: 'tenant-r101' },
      userRoles: [APP_ROLES.TEACHER],
    } as never;

    await expect(controller.getResult(tagged.jobId, request)).resolves.toBe(
      tagged,
    );
    expect(getReportResult).toHaveBeenCalledWith(
      tagged.jobId,
      'tenant-r101',
      'user-r101',
      [APP_ROLES.TEACHER],
    );
  });

  it.each([APP_ROLES.DEPUTY_ACADEMICS, APP_ROLES.DIRECTOR_OF_STUDIES])(
    'admits %s to poll an authorized report-card job',
    (role) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        JobResultController.prototype.getResult,
      );
      expect(roles).toContain(role);
    },
  );

  it('propagates retrieval failures instead of fabricating an empty result', async () => {
    getReportResult.mockRejectedValue(new Error('result lookup failed R101'));
    await expect(
      controller.getResult('2a75ad8c-d333-4ec8-85c3-c100911d987f', {
        user: { sub: 'user-r101', tenant_id: 'tenant-r101' },
      } as never),
    ).rejects.toThrow('result lookup failed R101');
  });
});
