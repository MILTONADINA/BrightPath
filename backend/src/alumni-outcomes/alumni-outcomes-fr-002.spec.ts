/**
 * FR-002 (BP-BLUEPRINT-0726-001): no complete label without source and
 * nonresponse evidence; a correction withdraws (revokes) the claim; zero
 * placeholders are never presented as measurements.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMetricsService } from './alumni-metrics.service';
import { AlumniStatsService } from '../alumni/alumni-stats.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { unboundEvidence } from './governed-evidence/evidence-double.spec-helper';
import {
  completenessLabel,
  MetricDefinitionView,
  MetricValueView,
  projectMetricRead,
} from './alumni-metric-definition.helper';
import {
  COMPLETE_DEFINITION,
  CTX,
  directRun,
} from './alumni-outcomes.spec-helper';
const DEF: MetricDefinitionView = {
  ...COMPLETE_DEFINITION,
  state: 'ACTIVE',
  kill_switch_engaged: false,
};
const VALUE: MetricValueView = {
  numerator: '30',
  denominator: '50',
  nonresponse_count: 12,
  cohort_size: 50,
  source_evidence_ref: 'SRC-1',
  nonresponse_evidence_ref: 'NR-1',
};

describe('FR-002 completeness labels and claim withdrawal', () => {
  it('COMPLETE only with denominator, nonresponse and both evidence refs', () => {
    expect(completenessLabel(DEF, VALUE)).toBe('COMPLETE');
    expect(
      completenessLabel(DEF, { ...VALUE, source_evidence_ref: null }),
    ).toBe('INCOMPLETE');
    expect(
      completenessLabel(DEF, { ...VALUE, nonresponse_evidence_ref: null }),
    ).toBe('INCOMPLETE');
    expect(completenessLabel(DEF, { ...VALUE, nonresponse_count: null })).toBe(
      'INCOMPLETE',
    );
  });

  it('no definition, no value or a withdrawn claim is NOT_MEASURED with no number', () => {
    expect(projectMetricRead(null, VALUE)).toMatchObject({
      completeness: 'NOT_MEASURED',
      numerator: null,
      denominator: null,
    });
    expect(projectMetricRead(DEF, null).completeness).toBe('NOT_MEASURED');
    expect(
      projectMetricRead({ ...DEF, state: 'WITHDRAWN' }, VALUE).completeness,
    ).toBe('NOT_MEASURED');
  });

  it('a value below the minimum cohort is suppressed (no count, no number)', () => {
    const p = projectMetricRead(DEF, { ...VALUE, cohort_size: 9 });
    expect(p).toMatchObject({
      suppressed: true,
      numerator: null,
      nonresponse_count: null,
    });
  });

  it('withdrawal is a compare-and-set revocation with an audit, not an edit', async () => {
    const tx = {
      alumni_metric_definitions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    const res = await service.withdraw(
      CTX,
      'm-1',
      {
        organization_id: 'o-1',
        expected_version: 1,
        reason_code: 'SOURCE_EVIDENCE_MISSING',
        correction_ref: 'COR-1',
        intent_id: 'intent-1',
      },
      directRun,
    );
    expect(res).toEqual({ id: 'm-1', state: 'WITHDRAWN', version: 2 });
    const call = tx.alumni_metric_definitions.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({
      tenant_id: 't-1',
      organization_id: 'o-1',
      id: 'm-1',
      version: 1,
    });
    expect(call.data).toMatchObject({
      state: 'WITHDRAWN',
      correction_ref: 'COR-1',
    });
    expect(call.data).not.toHaveProperty('numerator');
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.metric.withdrawn',
    );
  });

  it('a stale version is a typed conflict', async () => {
    const tx = {
      alumni_metric_definitions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(1),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    await expect(
      service.engageKillSwitch(CTX, 'm-1', 3, directRun),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT,
    });
  });

  it('administrative statistics carry no mentors/publicProfiles zeros', async () => {
    const prisma = {
      alumni: {
        count: jest.fn().mockResolvedValueOnce(40).mockResolvedValueOnce(8),
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };
    const stats = new AlumniStatsService(prisma as never);
    const res = await stats.getStatistics('t-1', {
      tenantWide: true,
      organizationIds: [],
    });
    // F49 FR-002 forbids a zero placeholder presented as a measurement. The
    // merged contract (F45 FR-007 / US-45.5) keeps the keys as explicit nulls
    // that are listed as not measured / not collected - never 0.
    expect(res.mentors).toBeNull();
    expect(res.publicProfiles).toBeNull();
    expect(res.notCollected).toEqual(['mentors', 'publicProfiles']);
    expect(res).toMatchObject({
      label: 'RECORDS',
      notMeasured: ['mentors', 'publicProfiles'],
    });
  });
});
