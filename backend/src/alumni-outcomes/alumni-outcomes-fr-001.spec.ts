/**
 * FR-001 (BP-BLUEPRINT-0726-001): no alumni metric is collected by default;
 * activation binds every definition element and any absence denies.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMetricsService } from './alumni-metrics.service';
import {
  collectionAllowed,
  METRIC_DEFINITION_ELEMENTS,
  missingDefinitionElements,
} from './alumni-metric-definition.helper';

import { COMPLETE_DEFINITION, CTX } from './alumni-outcomes.spec-helper';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { unboundEvidence } from './governed-evidence/evidence-double.spec-helper';

function prismaMock() {
  const tx = {
    alumni_metric_definitions: {
      create: jest.fn().mockResolvedValue({ id: 'm-1', version: 1 }),
    },
    audit_logs: { create: jest.fn() },
  };
  return {
    tx,
    alumni_metric_definitions: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
}

/** The service over the mock's delegates; `tx` is only what a write receives. */
function serviceOver(prisma: ReturnType<typeof prismaMock>) {
  return new AlumniMetricsService(
    prismaClientDouble({
      alumni_metric_definitions: prisma.alumni_metric_definitions,
      $transaction: prisma.$transaction,
    }),
    unboundEvidence(),
  );
}

describe('FR-001 metric definition completeness', () => {
  it('lists every element when nothing is defined (no default collection)', () => {
    expect(missingDefinitionElements({})).toEqual([
      ...METRIC_DEFINITION_ELEMENTS,
    ]);
    expect(collectionAllowed(null)).toBe(false);
  });

  it.each(METRIC_DEFINITION_ELEMENTS.map((e) => [e]))(
    'absence of %s denies collection',
    (element) => {
      const def = { ...COMPLETE_DEFINITION, [element]: null };
      expect(missingDefinitionElements(def)).toContain(element);
      expect(
        collectionAllowed({
          ...def,
          state: 'ACTIVE',
          kill_switch_engaged: false,
        }),
      ).toBe(false);
    },
  );

  it('a minimum cohort below the platform floor is treated as missing', () => {
    expect(
      missingDefinitionElements({ ...COMPLETE_DEFINITION, min_cohort: 3 }),
    ).toEqual(['min_cohort']);
  });

  it('an engaged kill switch denies collection even when complete', () => {
    expect(
      collectionAllowed({
        ...COMPLETE_DEFINITION,
        state: 'ACTIVE',
        kill_switch_engaged: true,
      }),
    ).toBe(false);
    expect(
      collectionAllowed({
        ...COMPLETE_DEFINITION,
        state: 'ACTIVE',
        kill_switch_engaged: false,
      }),
    ).toBe(true);
  });

  it('activation with a missing element is refused and writes nothing', async () => {
    const prisma = prismaMock();
    const service = serviceOver(prisma);
    const dto = {
      organization_id: 'o-1',
      intent_id: 'i-1',
      name: 'Employment',
      ...COMPLETE_DEFINITION,
      nonresponse_rule: undefined,
    };
    await expect(service.activate(CTX, dto as never)).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
      details: { missing_elements: ['nonresponse_rule'] },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a complete activation is scoped to tenant and leaf and audited in-transaction', async () => {
    const prisma = prismaMock();
    const service = serviceOver(prisma);
    const res = await service.activate(CTX, {
      organization_id: 'o-1',
      intent_id: 'i-1',
      name: 'Employment',
      ...COMPLETE_DEFINITION,
    } as never);
    expect(res).toEqual({ id: 'm-1', state: 'ACTIVE', version: 1 });
    const data =
      prisma.tx.alumni_metric_definitions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      state: 'ACTIVE',
    });
    expect(prisma.tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.metric.activated',
    );
  });

  it('a replay with a different payload is refused, never re-applied', async () => {
    const prisma = prismaMock();
    prisma.alumni_metric_definitions.findFirst.mockResolvedValue({
      id: 'm-1',
      version: 1,
      request_digest: 'different',
    });
    const service = serviceOver(prisma);
    await expect(
      service.activate(CTX, {
        organization_id: 'o-1',
        intent_id: 'i-1',
        name: 'x',
        ...COMPLETE_DEFINITION,
      } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('typed errors are DomainExceptions', () => {
    expect(
      new DomainException(
        ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
        'x',
      ).getStatus(),
    ).toBe(400);
  });
});
