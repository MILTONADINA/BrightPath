import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import { QueueStatusService } from './queue-status.service';
import { QueueStatusController } from './queue-status.controller';
import { JobResultController } from './job-result.controller';
import { JobResultService } from './job-result.service';
import { publicQueueErrorCode } from './queue-public-error.helper';
import type { PrismaService } from '../prisma/prisma.service';

const SKIP_THROTTLE_KEYS = [
  'THROTTLER:SKIPdefault',
  'THROTTLER:SKIPshort',
  'THROTTLER:SKIPmedium',
  'THROTTLER:SKIPlong',
];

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

  /** user_roles reader that returns `rows` only for the queried tenant. */
  function roleRows(
    rows: Array<{
      role: string;
      organization_id: string | null;
      tenant_id?: string | null;
    }>,
  ) {
    return {
      findMany: jest.fn(
        async ({ where }: { where: { tenant_id: string | null } }) =>
          rows
            .filter(
              (r) =>
                (r.tenant_id === undefined ? 't1' : r.tenant_id) ===
                where.tenant_id,
            )
            .map(({ role, organization_id }) => ({ role, organization_id })),
      ),
    };
  }

  it('FR-011 a school-scoped caller reads only its schools (tenant AND leaf-school predicates)', async () => {
    const count = jest.fn().mockResolvedValue(0);
    const findMany = jest.fn().mockResolvedValue([]);
    const svc = new QueueStatusService({
      job_queue: { count, findMany },
      user_roles: roleRows([{ role: 'admin', organization_id: 'o1' }]),
    } as unknown as PrismaService);
    await svc.getStatus({ tenantId: 't1', userId: 'u1' });
    expect(count.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: { in: ['o1'] },
      status: 'pending',
    });
  });

  it('FR-011 the platform operator sees control-plane counts only (global capability row)', async () => {
    const count = jest.fn().mockResolvedValue(2);
    const findMany = jest.fn();
    const svc = new QueueStatusService({
      // INV-AUTHZ-350: a live platform operator.
      ...liveOperatorReads('op'),
      job_queue: { count, findMany },
      user_roles: roleRows([
        { role: 'platform_admin', organization_id: null, tenant_id: null },
      ]),
    } as unknown as PrismaService);
    const out = await svc.getStatus({ userId: 'op' });
    expect(out.recentFailures).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('FR-011 deny: a role label with no capability row is refused (queue status and job result)', async () => {
    const count = jest.fn();
    const status = new QueueStatusService({
      job_queue: { count, findMany: jest.fn() },
      // The guard may have attached an "admin" label, but no persisted row carries the capability.
      user_roles: roleRows([{ role: 'student', organization_id: null }]),
    } as unknown as PrismaService);
    await expect(
      status.getStatus({ tenantId: 't1', userId: 'u1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(count).not.toHaveBeenCalled();

    const jobFind = jest.fn();
    const result = new JobResultService({
      job_queue: { findFirst: jobFind },
      user_roles: roleRows([]),
    } as unknown as PrismaService);
    await expect(
      result.getReportResult('j1', 't1', 'u1', ['admin'] as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // Denied before any job lookup: no existence oracle.
    expect(jobFind).not.toHaveBeenCalled();

    const noGlobal = new QueueStatusService({
      job_queue: { count, findMany: jest.fn() },
      user_roles: roleRows([
        { role: 'admin', organization_id: null, tenant_id: null },
      ]),
    } as unknown as PrismaService);
    await expect(noGlobal.getStatus({ userId: 'u1' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('FR-011 deny: a capability for another school answers the same 404 as an absent id', async () => {
    const absent = new JobResultService({
      job_queue: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: roleRows([{ role: 'admin', organization_id: 'o1' }]),
    } as unknown as PrismaService);
    const absentErr = await absent
      .getReportResult('j1', 't1', 'u1', [])
      .catch((e: unknown) => e);
    expect(absentErr).toBeInstanceOf(NotFoundException);

    const classes = {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'o2' }),
    };
    const otherSchool = new JobResultService({
      job_queue: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'j1',
          status: 'completed',
          payload: { classId: 'c1' },
          last_error: null,
          organization_id: null,
        }),
      },
      classes,
      user_roles: roleRows([{ role: 'admin', organization_id: 'o1' }]),
    } as unknown as PrismaService);
    const err = await otherSchool
      .getReportResult('j1', 't1', 'u1', [])
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe(
      (absentErr as NotFoundException).message,
    );
    expect(classes.findFirst.mock.calls[0][0].where).toEqual({
      id: 'c1',
      tenant_id: 't1',
    });
  });

  it("FR-011 deny: cross-tenant access - another tenant's capability row grants nothing here", async () => {
    // The caller holds the capability only in tenant t2; the request runs in t1.
    const rows = roleRows([
      { role: 'admin', organization_id: null, tenant_id: 't2' },
    ]);
    const count = jest.fn();
    const status = new QueueStatusService({
      job_queue: { count, findMany: jest.fn() },
      user_roles: rows,
    } as unknown as PrismaService);
    await expect(
      status.getStatus({ tenantId: 't1', userId: 'u1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(rows.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ tenant_id: 't1', user_id: 'u1' }),
    );
    expect(count).not.toHaveBeenCalled();

    // With a t1 grant, a t2 job id is filtered by the tenant predicate -> 404.
    const jobFind = jest.fn().mockResolvedValue(null);
    const result = new JobResultService({
      job_queue: { findFirst: jobFind },
      user_roles: roleRows([{ role: 'admin', organization_id: null }]),
    } as unknown as PrismaService);
    await expect(
      result.getReportResult('job-in-t2', 't1', 'u1', []),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(jobFind.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ id: 'job-in-t2', tenant_id: 't1' }),
    );
  });

  it('FR-011 last_error leaves only as a registered code', () => {
    expect(publicQueueErrorCode('JOB.GATE.BLOCKED')).toBe('JOB.GATE.BLOCKED');
    expect(
      publicQueueErrorCode('connect ECONNREFUSED 10.0.0.1:5432 user=x'),
    ).toBe('JOB.EXECUTION.FAILED');
    expect(publicQueueErrorCode(null)).toBeNull();
  });
});
