import {
  appendCorrection,
  computeHeadroom,
  PayrollRunVersion,
} from './payroll-corrections';
import { currencyMinorUnits, formatMinorUnits } from './payroll-money';
import { PAYROLL_AGGREGATE_READ, payrollAggregate } from './payroll-privacy';
import { Prisma } from '@prisma/client';

/**
 * MONEY review (CTO, a99bfff8f..433c94dd5): amounts are formatted at their own
 * currency's ISO 4217 minor units, never a hard-coded two decimals.
 * UGX has 0 minor units; TND has 3. Amounts are never summed across currencies.
 */
describe('payroll amounts use the currency minor units (MONEY)', () => {
  it('MONEY: a 0-minor-unit currency (UGX) formats and corrects without fraction digits', () => {
    expect(currencyMinorUnits('UGX')).toBe(0);
    expect(formatMinorUnits(new Prisma.Decimal('1500'), 'UGX')).toBe('1500');

    const headroom = computeHeadroom({
      approvedNet: '1500',
      currency: 'UGX',
      ledgers: [],
    });
    expect(headroom).toEqual({
      currency: 'UGX',
      approvedNet: '1500',
      committed: '0',
      remaining: '1500',
      returnedReleased: '0',
    });

    const parent: PayrollRunVersion = {
      runId: 'run-ugx',
      version: 1,
      parentRunId: null,
      approvedNet: '1500',
      currency: 'UGX',
      correctionId: null,
    };
    const corrected = appendCorrection({
      parent,
      known: [parent],
      correctionId: 'corr-ugx-1',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '-200',
      committed: '0',
    });
    expect(corrected).toMatchObject({
      ok: true,
      version: { version: 2, approvedNet: '1300', currency: 'UGX' },
    });

    // A fraction of a shilling is not a representable UGX amount.
    expect(
      appendCorrection({
        parent,
        known: [parent],
        correctionId: 'corr-ugx-2',
        kind: 'RETROACTIVE_RULE',
        deltaNet: '1.5',
        committed: '0',
      }),
    ).toEqual({ ok: false, code: 'payroll.input_invalid' });
  });

  it('MONEY: a 3-minor-unit currency (TND) formats and corrects to three fraction digits', () => {
    expect(currencyMinorUnits('TND')).toBe(3);
    expect(formatMinorUnits(new Prisma.Decimal('100.5'), 'TND')).toBe(
      '100.500',
    );

    const headroom = computeHeadroom({
      approvedNet: '100.5',
      currency: 'TND',
      ledgers: [],
    });
    expect(headroom.approvedNet).toBe('100.500');
    expect(headroom.remaining).toBe('100.500');

    const parent: PayrollRunVersion = {
      runId: 'run-tnd',
      version: 1,
      parentRunId: null,
      approvedNet: '100.5',
      currency: 'TND',
      correctionId: null,
    };
    const corrected = appendCorrection({
      parent,
      known: [parent],
      correctionId: 'corr-tnd-1',
      kind: 'LATE_RETURN',
      deltaNet: '0.125',
      committed: '0',
    });
    expect(corrected).toMatchObject({
      ok: true,
      version: { approvedNet: '100.625', currency: 'TND' },
    });

    // Four fraction digits exceed TND's three minor units.
    expect(
      appendCorrection({
        parent,
        known: [parent],
        correctionId: 'corr-tnd-2',
        kind: 'LATE_RETURN',
        deltaNet: '0.1255',
        committed: '0',
      }),
    ).toEqual({ ok: false, code: 'payroll.input_invalid' });
  });

  it('MONEY: a 2-minor-unit currency (USD) keeps two fraction digits', () => {
    expect(currencyMinorUnits('USD')).toBe(2);
    expect(
      computeHeadroom({ approvedNet: '10', currency: 'USD', ledgers: [] })
        .approvedNet,
    ).toBe('10.00');
  });

  it('MONEY: aggregates report each currency at its own minor units and never sum across currencies (FR-033)', () => {
    const net = (currency: string, amount: string, employeeId: string) => ({
      employeeId,
      kind: 'NET' as const,
      amount,
      currency,
      ruleId: null,
      sourceRef: `member:${employeeId}:net`,
    });
    const outcome = payrollAggregate({
      requester: {
        tenantId: 't1',
        organizationId: 'o1',
        purpose: 'payroll',
        capabilities: [PAYROLL_AGGREGATE_READ],
      },
      run: { tenantId: 't1', organizationId: 'o1' },
      lines: [
        net('UGX', '3000', 'emp-1'),
        net('UGX', '1000', 'emp-2'),
        net('TND', '10.5', 'emp-3'),
      ],
      minCohortSize: 1,
    });
    expect(outcome).toEqual({
      status: 'OK',
      employeeCount: 3,
      totals: { UGX: '4000', TND: '10.500' },
    });
  });
});
