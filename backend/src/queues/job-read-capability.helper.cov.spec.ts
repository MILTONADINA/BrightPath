import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  JobReadCapabilityDenied,
  holdsGlobalJobsCapability,
  resolveJobsCapabilityScope,
} from './job-read-capability.helper';

jest.mock('../common/organization-scope.helper', () => ({
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));

const resolve = resolveActorCapabilityOrganizationScope as jest.Mock;

describe('job read capability', () => {
  beforeEach(() => resolve.mockReset());

  it('denies a missing tenant or user before looking up rows', async () => {
    await expect(
      resolveJobsCapabilityScope(
        {} as never,
        JOBS_CAPABILITIES.QUEUE_STATUS_READ,
        '',
        'u1',
      ),
    ).rejects.toBeInstanceOf(JobReadCapabilityDenied);
    expect(resolve).not.toHaveBeenCalled();
  });

  it('wraps a forbidden scope miss and rethrows other errors', async () => {
    const scope = { tenantWide: false, organizationIds: ['org-1'] };
    resolve.mockResolvedValueOnce(scope);
    const prisma = { user_roles: {} } as never;
    await expect(
      resolveJobsCapabilityScope(
        prisma,
        JOBS_CAPABILITIES.QUEUE_STATUS_READ,
        't1',
        'u1',
      ),
    ).resolves.toEqual(scope);
    expect(resolve).toHaveBeenCalledWith(
      prisma,
      't1',
      'u1',
      expect.arrayContaining([APP_ROLES.PLATFORM_ADMIN]),
    );

    resolve.mockRejectedValueOnce(new ForbiddenException('no'));
    await expect(
      resolveJobsCapabilityScope(
        prisma,
        JOBS_CAPABILITIES.QUEUE_STATUS_READ,
        't1',
        'u1',
      ),
    ).rejects.toBeInstanceOf(JobReadCapabilityDenied);

    resolve.mockRejectedValueOnce(new Error('db down'));
    await expect(
      resolveJobsCapabilityScope(
        prisma,
        JOBS_CAPABILITIES.QUEUE_STATUS_READ,
        't1',
        'u1',
      ),
    ).rejects.toThrow('db down');
  });

  it('holds a global grant only for a platform-admin row', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { role: 'teacher', organization_id: null },
      { role: APP_ROLES.PLATFORM_ADMIN, organization_id: null },
    ]);
    // INV-AUTHZ-350: u1 is a live platform operator.
    const prisma = {
      ...liveOperatorReads('u1'),
      user_roles: { findMany },
    } as never;
    expect(
      await holdsGlobalJobsCapability(
        prisma,
        JOBS_CAPABILITIES.REPORT_RESULT_READ,
        'u1',
      ),
    ).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
    expect(
      await holdsGlobalJobsCapability(
        prisma,
        JOBS_CAPABILITIES.SCHEDULE_READ,
        '',
      ),
    ).toBe(false);

    expect(
      await holdsGlobalJobsCapability(
        prisma,
        JOBS_CAPABILITIES.SCHEDULE_READ,
        'u1',
      ),
    ).toBe(true);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'u1', tenant_id: null, organization_id: null },
      }),
    );
    findMany.mockResolvedValueOnce([
      { role: 'teacher', organization_id: null },
    ]);
    expect(
      await holdsGlobalJobsCapability(
        prisma,
        JOBS_CAPABILITIES.SCHEDULE_READ,
        'u1',
      ),
    ).toBe(false);
  });
});
