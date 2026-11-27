import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { DomainException } from '../../common/errors/domain.exception';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReportCardsController } from './report-cards.controller';

/**
 * BP-REPORT-CARD-ISSUE-001 (feature 31, Release Status C6, O-31-3;
 * FIRST_SCHOOL_PORTAL_V1 section B): report cards are an OWNER-DECISION
 * candidate, disabled unless the packet enables them. Feature 31 places that
 * refusal at release admission: "An operation the active profile does not
 * admit answers the single registered disabled-operation response before any
 * domain read". The legacy generator GET /api/v1/report-cards/student/:id has
 * no catalogue entry (UNLISTED_BINDING), so:
 *
 * - a release-restricted runtime (NODE_ENV other than development/test, or
 *   VERCEL=1, or any VERCEL_ENV) refuses it with 404 RELEASE.OPERATION.DISABLED
 *   before the handler runs;
 * - a development/test runtime is report-only by design and serves it, which
 *   is what a warn-only staging stack observes.
 */
const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;

const HANDLERS = {
  generateReportCard: ReportCardsController.prototype.generateReportCard,
  generateBulkReportCards:
    ReportCardsController.prototype.generateBulkReportCards,
};

function ctx(handler: keyof typeof HANDLERS): ExecutionContext {
  const fn = HANDLERS[handler];
  return {
    getHandler: () => fn,
    getClass: () => ReportCardsController,
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as never;
}

function guard() {
  const reflector = { getAllAndOverride: () => undefined } as never;
  const state = {
    isDisabled: jest.fn().mockResolvedValue(false),
    isDisabledFresh: jest.fn().mockResolvedValue(false),
  };
  const admission = {
    admittedOperationIds: jest.fn().mockResolvedValue(new Set()),
  };
  const catalogue = new ReleaseCatalogueGateService(
    RELEASE_CATALOGUE_ENTRIES,
    admission as never,
  );
  return {
    g: new ReleaseOperationGuard(reflector, state as never, catalogue),
    catalogue,
  };
}

describe('BP-REPORT-CARD-ISSUE-001 legacy report-card generator under the release gate', () => {
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};
  beforeEach(() => {
    for (const k of ENV_KEYS) saved[k] = process.env[k];
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it.each(['generateReportCard', 'generateBulkReportCards'] as const)(
    'BP-REPORT-CARD-ISSUE-001 %s has no catalogue entry (UNLISTED_BINDING)',
    async (handler) => {
      process.env.NODE_ENV = 'test';
      const { verdict } = await guard().catalogue.evaluate(ctx(handler));
      expect(verdict).toEqual(
        expect.objectContaining({
          allow: false,
          reason: 'UNLISTED_BINDING',
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      );
    },
  );

  it.each([
    ['NODE_ENV=production', { NODE_ENV: 'production' }],
    ['NODE_ENV=staging', { NODE_ENV: 'staging' }],
    [
      'NODE_ENV=development with VERCEL=1',
      { NODE_ENV: 'development', VERCEL: '1' },
    ],
    [
      'NODE_ENV=test with VERCEL_ENV=preview',
      { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
    ],
  ])(
    'BP-REPORT-CARD-ISSUE-001 a release-restricted runtime (%s) refuses the generator with 404 RELEASE.OPERATION.DISABLED',
    async (_label, env) => {
      Object.assign(process.env, env);
      let thrown: unknown;
      try {
        await guard().g.canActivate(ctx('generateReportCard'));
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).getStatus()).toBe(404);
      expect((thrown as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    },
  );

  it.each(['development', 'test'])(
    'BP-REPORT-CARD-ISSUE-001 NODE_ENV=%s without Vercel markers is report-only and serves the generator',
    async (nodeEnv) => {
      process.env.NODE_ENV = nodeEnv;
      await expect(
        guard().g.canActivate(ctx('generateReportCard')),
      ).resolves.toBe(true);
    },
  );
});
