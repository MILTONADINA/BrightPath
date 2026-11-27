import { ForbiddenException } from '@nestjs/common';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import { JobSchedulePolicyService } from './job-schedule-policy.service';
import {
  createScheduleVersion,
  disableSchedule,
  listSchedulePolicies,
} from './workflow-files-offline-jobs.helper';

jest.mock('./workflow-files-offline-jobs.helper');

describe('JobSchedulePolicyService', () => {
  const prisma = {} as never;
  const svc = new JobSchedulePolicyService(prisma);
  const cap = JOBS_CAPABILITIES.SCHEDULE_READ;
  const operator = { userId: 'op1', roles: ['platform_admin'] };

  beforeEach(() => jest.resetAllMocks());

  it('lists for the platform operator with the default and an explicit page', async () => {
    (listSchedulePolicies as jest.Mock).mockResolvedValue({ items: [] });
    await expect(svc.list(operator, cap)).resolves.toEqual({ items: [] });
    expect(listSchedulePolicies).toHaveBeenCalledWith(prisma, 25, undefined);
    await svc.list(operator, cap, 5, 'cur');
    expect(listSchedulePolicies).toHaveBeenLastCalledWith(prisma, 5, 'cur');
  });

  it('creates a version and disables as the authorized actor', async () => {
    (createScheduleVersion as jest.Mock).mockResolvedValue({ v: 1 });
    (disableSchedule as jest.Mock).mockResolvedValue({ v: 2 });
    const dto = { x: 1 } as never;
    await expect(
      svc.createVersion(
        operator,
        JOBS_CAPABILITIES.SCHEDULE_VERSION_CREATE,
        'k',
        dto,
      ),
    ).resolves.toEqual({ v: 1 });
    expect(createScheduleVersion).toHaveBeenCalledWith(prisma, 'k', dto, 'op1');
    await expect(
      svc.disable(operator, JOBS_CAPABILITIES.SCHEDULE_DISABLE, 'k', dto),
    ).resolves.toEqual({ v: 2 });
    expect(disableSchedule).toHaveBeenCalledWith(prisma, 'k', dto, 'op1');
  });

  it.each([
    ['no user id', { roles: ['platform_admin'] }],
    ['no roles', { userId: 'u' }],
    [
      'school role without control-plane capability',
      { userId: 'u', roles: ['teacher', 'bogus-role'] },
    ],
  ])('denies %s before touching data', (_n, actor) => {
    expect(() => svc.list(actor, cap)).toThrow(ForbiddenException);
    expect(() => svc.createVersion(actor, cap, 'k', {} as never)).toThrow(
      'Platform operator capability required',
    );
    expect(() => svc.disable(actor, cap, 'k', {} as never)).toThrow(
      ForbiddenException,
    );
    expect(listSchedulePolicies).not.toHaveBeenCalled();
    expect(createScheduleVersion).not.toHaveBeenCalled();
    expect(disableSchedule).not.toHaveBeenCalled();
  });
});
