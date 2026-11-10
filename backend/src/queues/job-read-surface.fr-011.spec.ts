import { NotFoundException } from '@nestjs/common';
import { QueueStatusService } from './queue-status.service';
import { QueueStatusController } from './queue-status.controller';
import { JobResultController } from './job-result.controller';
import { JobResultService } from './job-result.service';
import { publicQueueErrorCode } from './queue-public-error.helper';
import type { PrismaService } from '../prisma/prisma.service';

const SKIP_THROTTLE_KEYS = ['THROTTLER:SKIPdefault', 'THROTTLER:SKIPshort', 'THROTTLER:SKIPmedium', 'THROTTLER:SKIPlong'];

function metadataKeys(target: object): string[] {
  return Reflect.getMetadataKeys(target).map(String);
}

describe('FR-011 job read surfaces', () => {
  it('FR-011 no job read surface carries @SkipThrottle and each declares a limiter', () => {
    for (const [cls, method] of [
      [QueueStatusController, QueueStatusController.prototype.getStatus],
      [JobResultController, JobResultController.prototype.getResult],
    ] as const) {
      const keys = [...metadataKeys(cls), ...metadataKeys(method)];
      expect(keys.some((k) => SKIP_THROTTLE_KEYS.includes(k))).toBe(false);
      expect(keys.some((k) => k.startsWith('THROTTLER:LIMIT'))).toBe(true);
    }
  });

  it('FR-011 a school-scoped caller reads only its schools (tenant AND leaf-school predicates)', async () => {
    const count = jest.fn().mockResolvedValue(0);
    const findMany = jest.fn().mockResolvedValue([]);
    const svc = new QueueStatusService({ job_queue: { count, findMany } } as unknown as PrismaService);
    await svc.getStatus({
      tenantId: 't1',
      organizationScope: { tenantWide: false, organizationIds: ['o1'] },
    });
    expect(count.mock.calls[0][0].where).toEqual({ tenant_id: 't1', organization_id: { in: ['o1'] }, status: 'pending' });
  });

  it('FR-011 the platform operator sees control-plane counts only', async () => {
    const count = jest.fn().mockResolvedValue(2);
    const findMany = jest.fn();
    const svc = new QueueStatusService({ job_queue: { count, findMany } } as unknown as PrismaService);
    const out = await svc.getStatus({ roles: ['platform_admin'], organizationScope: { tenantWide: true, organizationIds: [] } });
    expect(out.recentFailures).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('FR-011 a cross-school job id returns the same 404 as an absent id', async () => {
    const absent = new JobResultService({
      job_queue: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService);
    await expect(
      absent.getReportResult('j1', 't1', 'u1', [], { tenantWide: false, organizationIds: ['o1'] }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const classes = { findFirst: jest.fn().mockResolvedValue({ organization_id: 'o2' }) };
    const otherSchool = new JobResultService({
      job_queue: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'j1', status: 'completed', payload: { classId: 'c1' }, last_error: null, organization_id: null,
        }),
      },
      classes,
    } as unknown as PrismaService);
    const err = await otherSchool
      .getReportResult('j1', 't1', 'u1', [], { tenantWide: false, organizationIds: ['o1'] })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe('Report job not found');
    expect(classes.findFirst.mock.calls[0][0].where).toEqual({ id: 'c1', tenant_id: 't1' });
  });

  it('FR-011 last_error leaves only as a registered code', () => {
    expect(publicQueueErrorCode('JOB.GATE.BLOCKED')).toBe('JOB.GATE.BLOCKED');
    expect(publicQueueErrorCode('connect ECONNREFUSED 10.0.0.1:5432 user=x')).toBe('JOB.EXECUTION.FAILED');
    expect(publicQueueErrorCode(null)).toBeNull();
  });
});
