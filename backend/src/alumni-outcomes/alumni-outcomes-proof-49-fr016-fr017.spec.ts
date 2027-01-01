/**
 * Row proofs FR-016 and FR-017 for feature 49. Real guard, register, helper
 * and service run; only Prisma (DB boundary) is faked.
 */
import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import { ErrorCode } from '../common/errors/error-codes';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import {
  unboundEvidence,
  versionInForce,
} from './governed-evidence/evidence-double.spec-helper';
import {
  ALUMNI_OUTCOMES_REGISTER,
  GLOBAL_AC_COLUMNS,
  isRowActivatable,
  rowActivationBlockers,
} from './alumni-outcomes-register';
import {
  ALUMNI_OUTCOMES_OPERATION_KEY,
  AlumniOutcomesActivationGuard,
} from './alumni-outcomes-activation.guard';
import { AlumniOutcomeReportsController } from './alumni-outcome-reports.controller';
import { AlumniGeographyService } from './alumni-geography.service';
import { DIFFERENCING_WINDOW_MS } from './alumni-report-differencing.helper';
import { CTX } from './alumni-outcomes.spec-helper';

function guardContext(handler: () => void) {
  return {
    getHandler: () => handler,
    getClass: () => AlumniOutcomeReportsController,
    switchToHttp: () => ({
      getRequest: () => ({ authorizedRoles: ['admin'] }),
    }),
  } as never;
}

describe('feature 49 FR-016 and FR-017 row proofs', () => {
  // FR-016 refusal is a release-restricted runtime's answer (feature 49
  // "Stored holders", PROVISIONAL).
  beforeEach(() => {
    process.env.VERCEL_ENV = 'production';
  });
  afterEach(() => {
    delete process.env.VERCEL_ENV;
  });

  it('BP-GLOBAL-AC-013 FR-016: PENDING cells 001..012 block activation of every owned row and the guard answers disabled before any capability check', () => {
    const rows = Object.keys(ALUMNI_OUTCOMES_REGISTER);
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      const cells =
        ALUMNI_OUTCOMES_REGISTER[row as keyof typeof ALUMNI_OUTCOMES_REGISTER];
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
      expect(
        GLOBAL_AC_COLUMNS.slice(0, 12).every((c) => cells[c] === 'PENDING'),
      ).toBe(true);
      expect(rowActivationBlockers(row)).toEqual(
        GLOBAL_AC_COLUMNS.slice(0, 12),
      );
      expect(isRowActivatable(row)).toBe(false);
    }
    // Every real route of the report controller is bound to a blocked row and
    // refused with the registered disabled response even for an admin.
    const guard = new AlumniOutcomesActivationGuard(new Reflector());
    const proto = AlumniOutcomeReportsController.prototype as unknown as Record<
      string,
      () => void
    >;
    const bound = Object.getOwnPropertyNames(proto).filter(
      (n) =>
        n !== 'constructor' &&
        Reflect.getMetadata(ALUMNI_OUTCOMES_OPERATION_KEY, proto[n]),
    );
    expect(bound.length).toBeGreaterThan(0);
    for (const name of bound) {
      expect(() => guard.canActivate(guardContext(proto[name]))).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    }
    // A route with no bound row is refused too: absence is never admission.
    expect(() => guard.canActivate(guardContext(() => undefined))).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('BP-BLUEPRINT-0727-001 FR-017: report reads carry the 20 per minute principal budget and overlapping-cohort differencing by one principal within 24 hours is detected and signalled', async () => {
    for (const handler of [
      'employmentReport',
      'geographyProjection',
    ] as const) {
      const fn = AlumniOutcomeReportsController.prototype[handler];
      expect(Reflect.getMetadata(`${THROTTLER_LIMIT}long`, fn)).toBe(20);
      expect(Reflect.getMetadata(`${THROTTLER_TTL}long`, fn)).toBe(60_000);
    }
    expect(DIFFERENCING_WINDOW_MS).toBe(24 * 60 * 60 * 1000);

    const store: Array<Record<string, unknown>> = [];
    const reads = {
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        store.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id &&
            r.principal_id === where.principal_id &&
            r.report_class === where.report_class &&
            r.base_digest === where.base_digest &&
            (r.created_at as Date) >= (where.created_at as { gte: Date }).gte,
        ),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        store.push(data);
      }),
    };
    const tx = {
      alumni_report_reads: reads,
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const evidence = unboundEvidence();
    jest
      .spyOn(evidence, 'findInForce')
      .mockResolvedValue(
        versionInForce({ as_of: new Date('2026-11-01'), data: null }),
      );
    const service = new AlumniGeographyService(
      prismaClientDouble(prisma),
      evidence,
    );
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const suspected = () =>
      log.mock.calls.filter((c) =>
        String(c[0]).includes('alumni_report_differencing_suspected_total'),
      );

    await service.project(CTX, {
      organization_id: 'o-1',
      level: 'COUNTRY',
      filter_key: 'a',
    } as never);
    await service.project(CTX, {
      organization_id: 'o-1',
      level: 'COUNTRY',
      filter_key: 'a',
    } as never);
    expect(suspected()).toHaveLength(0); // identical repeat is not differencing
    await service.project(CTX, {
      organization_id: 'o-1',
      level: 'COUNTRY',
      filter_key: 'b',
    } as never);
    expect(suspected()).toHaveLength(1); // same base, different filter
    expect(String(suspected()[0][0])).toContain('GEOGRAPHY');
    expect(JSON.stringify(store)).not.toMatch(/"count"/);

    // Another principal's reads never trigger a differencing signal for this one.
    await service.project({ ...CTX, actorId: 'u-2' }, {
      organization_id: 'o-1',
      level: 'COUNTRY',
      filter_key: 'c',
    } as never);
    expect(suspected()).toHaveLength(1);
    // The lookup is scoped to tenant, leaf and principal with a bounded take.
    expect(reads.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      principal_id: 'u-1',
    });
    log.mockRestore();
  });
});
