import { InternalServerErrorException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { AnalyticsRiskService } from './analytics-risk.service';
import { RiskAlertsQueryDto } from './dto/predictive-query.dto';
import {
  riskAlertCueState,
  toRiskAlertCueRow,
} from './legacy-risk-alert-cue.helper';

/**
 * FR-007 (features/feature-63 line 59): "alerts become review-required cues".
 * GET /analytics/risk/alerts lists legacy risk_alerts rows as
 * { alertId, studentId, state, reasonCodes[], limits, reviewRequired: true,
 * createdAt }: no severity, riskScore or riskLevel field, no severity filter,
 * the legacy flags map to SUGGESTED / UNDER_REVIEW / DISMISSED and never to
 * CONFIRMED_BY_HUMAN, the page passes the FR-002 forbidden-field guard, and
 * keyset paging (<= 100) and the tenant + school predicates are kept.
 */
const legacyRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'a0000000-0000-4000-8000-000000000001',
  tenant_id: 't1',
  student_id: 's0000000-0000-4000-8000-000000000001',
  alert_type: 'attendance',
  severity: 'critical',
  title: 'Student at risk',
  description: 'High risk of failing',
  is_acknowledged: false,
  is_resolved: false,
  created_at: new Date('2026-11-01T00:00:00Z'),
  acknowledged_at: null,
  resolved_at: null,
  ...overrides,
});

describe('FR-007 legacy risk alerts are review-required cues', () => {
  it.each([
    [false, false, 'SUGGESTED'],
    [null, null, 'SUGGESTED'],
    [true, false, 'UNDER_REVIEW'],
    [true, true, 'DISMISSED'],
    [false, true, 'DISMISSED'],
  ])(
    'FR-007 maps acknowledged=%s resolved=%s to %s, never CONFIRMED_BY_HUMAN',
    (ack, resolved, state) => {
      const mapped = riskAlertCueState({
        is_acknowledged: ack as boolean | null,
        is_resolved: resolved as boolean | null,
      });
      expect(mapped).toBe(state);
      expect(mapped).not.toBe('CONFIRMED_BY_HUMAN');
    },
  );

  it('FR-007 the row has exactly the cue fields and drops severity, title and description', () => {
    const row = toRiskAlertCueRow(legacyRow());
    expect(Object.keys(row).sort()).toEqual(
      [
        'alertId',
        'createdAt',
        'limits',
        'reasonCodes',
        'reviewRequired',
        'state',
        'studentId',
      ].sort(),
    );
    expect(row).toMatchObject({
      alertId: 'a0000000-0000-4000-8000-000000000001',
      studentId: 's0000000-0000-4000-8000-000000000001',
      state: 'SUGGESTED',
      reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
      reviewRequired: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    });
    expect(row.limits).toMatch(/not a finding/);
    expect(JSON.stringify(row)).not.toMatch(
      /severity|critical|riskScore|riskLevel|at risk|High risk/i,
    );
  });

  it('FR-007 a missing creation time stays null instead of being invented', () => {
    expect(
      toRiskAlertCueRow(legacyRow({ created_at: null })).createdAt,
    ).toBeNull();
  });

  it('FR-007 an unknown alert type maps to the generic legacy reason code', () => {
    expect(
      toRiskAlertCueRow(legacyRow({ alert_type: 'behaviour' })).reasonCodes,
    ).toEqual(['LEGACY_SIGNAL']);
  });
});

describe('FR-007 the query has no severity filter', () => {
  const options = { whitelist: true, forbidNonWhitelisted: true };

  it('FR-007 refuses a severity query parameter (global ValidationPipe options)', async () => {
    const errors = await validate(
      plainToInstance(RiskAlertsQueryDto, { severity: 'high' }),
      options,
    );
    expect(errors.map((e) => e.property)).toContain('severity');
  });

  it('FR-007 accepts a cue state and refuses CONFIRMED_BY_HUMAN as a filter', async () => {
    const ok = await validate(
      plainToInstance(RiskAlertsQueryDto, {
        state: 'UNDER_REVIEW',
        limit: 100,
      }),
      options,
    );
    expect(ok).toEqual([]);
    const bad = await validate(
      plainToInstance(RiskAlertsQueryDto, { state: 'CONFIRMED_BY_HUMAN' }),
      options,
    );
    expect(bad.map((e) => e.property)).toContain('state');
    const big = await validate(
      plainToInstance(RiskAlertsQueryDto, { limit: 101 }),
      options,
    );
    expect(big.map((e) => e.property)).toContain('limit');
  });
});

describe('FR-007 GET /analytics/risk/alerts route and service', () => {
  const context = {
    tenantId: 't1',
    userId: 'u1',
    authorizedRoleRows: [],
    organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
  };

  function makePrisma(rows: unknown[]) {
    return {
      profiles: { findUnique: jest.fn() },
      risk_alerts: {
        findMany: jest.fn().mockResolvedValue(rows),
        findFirst: jest.fn(),
      },
      students: { findMany: jest.fn() },
    };
  }

  it('FR-007 the service keeps keyset paging and tenant + school predicates and returns cues', async () => {
    const prisma = makePrisma([legacyRow({ is_acknowledged: true })]);
    const service = new AnalyticsRiskService(prisma as never);
    const page = await service.listAlerts('u1', 'acknowledged', context, {
      limit: 100,
    });
    const arg = prisma.risk_alerts.findMany.mock.calls[0][0];
    expect(arg.take).toBe(101);
    expect(arg.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    expect(arg.where).toMatchObject({
      tenant_id: 't1',
      students: { organization_id: { in: ['school-a'] } },
      is_acknowledged: true,
    });
    expect(arg.where).not.toHaveProperty('severity');
    expect(page.data[0].state).toBe('UNDER_REVIEW');
    expect(page.data[0]).not.toHaveProperty('severity');
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('FR-007 the route maps a cue state to the legacy flag filter', async () => {
    const service = {
      listAlerts: jest
        .fn()
        .mockResolvedValue({
          data: [],
          meta: { limit: 25, hasMore: false, nextCursor: null },
        }),
    };
    const controller = new AnalyticsRiskController(service as never);
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    };
    await controller.listAlerts(
      { state: 'DISMISSED', limit: 25 },
      req as never,
    );
    expect(service.listAlerts).toHaveBeenCalledWith(
      'u1',
      'resolved',
      expect.objectContaining({ tenantId: 't1' }),
      { limit: 25, after: undefined },
    );
  });

  it('FR-007 the route refuses a page carrying a risk level (FR-002 forbidden-field guard)', async () => {
    const service = {
      listAlerts: jest.fn().mockResolvedValue({
        data: [{ alertId: 'a1', riskLevel: 'high' }],
        meta: { limit: 25, hasMore: false, nextCursor: null },
      }),
    };
    const controller = new AnalyticsRiskController(service as never);
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    };
    await expect(
      controller.listAlerts({}, req as never),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });
});
