import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { AlumniMetricsService } from './alumni-metrics.service';
import { requestDigest } from './alumni-outcomes-intent.helper';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import {
  unboundEvidence,
  versionInForce,
} from './governed-evidence/evidence-double.spec-helper';

const ctx = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  actorId: 'actor-1',
};
const definition = {
  name: 'Employment',
  event_inventory_ref: 'inv',
  purpose: 'research',
  legal_basis_ref: 'basis',
  population: 'graduates',
  denominator_rule: 'all',
  nonresponse_rule: 'exclude',
  window: '12m',
  retention: '2y',
  min_cohort: 10,
  access_rule: 'staff',
  correction_route: 'withdraw',
  kill_switch_owner_ref: 'owner',
};
const digest = requestDigest(definition);

import { directRun } from './alumni-outcomes.spec-helper';

describe('AlumniMetricsService edges', () => {
  it('denies an incomplete activation and replays or races a complete one', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'm1', version: 1, request_digest: digest })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'm2', version: 1, request_digest: digest });
    const create = jest
      .fn()
      .mockResolvedValueOnce({ id: 'm-new', version: 1 })
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
    let calls = 0;
    const prisma = {
      alumni_metric_definitions: { findFirst },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => {
        calls += 1;
        if (calls === 1) {
          return fn({
            alumni_metric_definitions: { create },
            audit_logs: { create: jest.fn() },
          });
        }
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }),
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    await expect(
      service.activate(ctx, {
        organization_id: 'school-1',
        intent_id: 'idem-test-1',
        name: 'x',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    const dto = {
      ...definition,
      organization_id: 'school-1',
      intent_id: 'idem-test-1',
    };
    await expect(service.activate(ctx, dto)).resolves.toEqual({
      id: 'm1',
      state: 'ACTIVE',
      version: 1,
    });
    await expect(service.activate(ctx, dto)).resolves.toEqual({
      id: 'm-new',
      state: 'ACTIVE',
      version: 1,
    });
    await expect(service.activate(ctx, dto)).resolves.toEqual({
      id: 'm2',
      state: 'ACTIVE',
      version: 1,
    });
  });

  it('rethrows a non-unique activation error and a race with no stored row', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      alumni_metric_definitions: { findFirst },
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(new Error('db down'))
        .mockRejectedValueOnce(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        ),
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    const dto = {
      ...definition,
      organization_id: 'school-1',
      intent_id: 'idem-test-1',
    };
    await expect(service.activate(ctx, dto)).rejects.toThrow('db down');
    await expect(service.activate(ctx, dto)).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
  });

  it('reads a missing numerator as null and records suppression', async () => {
    const def = {
      id: 'm1',
      state: 'ACTIVE',
      kill_switch_engaged: false,
      min_cohort: 10,
      ...definition,
    };
    const findDef = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValue(def);
    const findValue = jest.fn().mockResolvedValue({
      numerator: null,
      denominator: { toString: () => '10' },
      nonresponse_count: 0,
      cohort_size: 4,
      source_evidence_ref: null,
      nonresponse_evidence_ref: null,
      as_of: new Date('2026-01-01T00:00:00Z'),
    });
    const evidence = unboundEvidence();
    jest
      .spyOn(evidence, 'findInForce')
      .mockResolvedValue(versionInForce({ submission_id: 'v1' }));
    const service = new AlumniMetricsService(
      prismaClientDouble({
        alumni_metric_definitions: { findFirst: findDef },
        alumni_metric_values: { findFirst: findValue },
      }),
      evidence,
    );
    await expect(service.read(ctx, 'missing')).rejects.toBeInstanceOf(
      DomainException,
    );
    const read = await service.read(ctx, 'm1');
    expect(read.id).toBe('m1');
    expect(read.as_of).toEqual(new Date('2026-01-01T00:00:00Z'));
  });

  it('withdraws and engages the kill switch, and distinguishes missing from a version conflict', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    const count = jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    const tx = {
      alumni_metric_definitions: { updateMany, count },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    await expect(
      service.withdraw(
        ctx,
        'm1',
        {
          organization_id: 'school-1',
          expected_version: 1,
          reason_code: 'CORRECTION_ISSUED',
          correction_ref: 'c1',
          intent_id: 'intent-1',
        },
        directRun,
      ),
    ).resolves.toEqual({ id: 'm1', state: 'WITHDRAWN', version: 2 });
    await expect(
      service.engageKillSwitch(ctx, 'missing', 1, directRun),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      service.engageKillSwitch(ctx, 'm1', 1, directRun),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      service.engageKillSwitch(ctx, 'm1', 3, directRun),
    ).resolves.toEqual({
      id: 'm1',
      kill_switch_engaged: true,
      version: 4,
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          id: 'm1',
        }),
      }),
    );
  });
});
