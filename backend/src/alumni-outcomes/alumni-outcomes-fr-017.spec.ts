/**
 * FR-017 (BP-BLUEPRINT-0727-001, -0728-001): report and geography reads are
 * rate-limited per principal (provisional 20/min) and repeated differencing
 * over overlapping cohorts within 24 h is detected.
 */
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import {
  ALUMNI_REPORT_THROTTLE,
  DIFFERENCING_WINDOW_MS,
  differencingSuspected,
  trackReportRead,
} from './alumni-report-differencing.helper';
import { AlumniOutcomeReportsController } from './alumni-outcome-reports.controller';
import { CTX } from './alumni-outcomes.spec-helper';

describe('FR-017 per-principal report budget and differencing detection', () => {
  it('report reads carry a 20 per minute override', () => {
    expect(ALUMNI_REPORT_THROTTLE).toEqual({
      long: { limit: 20, ttl: 60_000 },
    });
    for (const handler of [
      'employmentReport',
      'geographyProjection',
    ] as const) {
      const fn = AlumniOutcomeReportsController.prototype[handler];
      expect(Reflect.getMetadata(`${THROTTLER_LIMIT}long`, fn)).toBe(20);
      expect(Reflect.getMetadata(`${THROTTLER_TTL}long`, fn)).toBe(60_000);
    }
  });

  it('same base population through different filters is a differencing pair', () => {
    expect(
      differencingSuspected([{ base_digest: 'b', filter_digest: 'f1' }], {
        base_digest: 'b',
        filter_digest: 'f2',
      }),
    ).toBe(true);
    expect(
      differencingSuspected([{ base_digest: 'b', filter_digest: 'f1' }], {
        base_digest: 'b',
        filter_digest: 'f1',
      }),
    ).toBe(false);
    expect(
      differencingSuspected([{ base_digest: 'other', filter_digest: 'f1' }], {
        base_digest: 'b',
        filter_digest: 'f2',
      }),
    ).toBe(false);
  });

  it('tracking looks back 24 h for this principal in this leaf only, bounded', async () => {
    const db = {
      alumni_report_reads: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ base_digest: 'b', filter_digest: 'f1' }]),
        create: jest.fn(),
      },
    };
    const now = new Date('2026-11-10T12:00:00Z');
    const suspected = await trackReportRead(
      db as never,
      CTX,
      'GEOGRAPHY',
      { base_digest: 'b', filter_digest: 'f2' },
      now,
    );
    expect(suspected).toBe(true);
    const args = db.alumni_report_reads.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      principal_id: 'u-1',
      created_at: { gte: new Date(now.getTime() - DIFFERENCING_WINDOW_MS) },
    });
    expect(args.take).toBe(200);
    expect(
      db.alumni_report_reads.create.mock.calls[0][0].data,
    ).not.toHaveProperty('count');
  });
});
