import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { unregisteredRouteRefusal } from '../release-catalogue/adr007-unregistered-route.helper';
import { ErrorCode } from '../common/errors/error-codes';

/** Existing INV-AUTHZ-028 / feature 19 FR-005, not a release admission. */
describe('finance decision-page jobs keep their existing release refusal', () => {
  let routes: CompiledRoute[];
  let guard: ReleaseOperationGuard;
  let module: TestingModule;
  const previousNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    routes = compiledRoutesOf(loadAppModule({ fullSurface: true }));
    module = await Test.createTestingModule({
      providers: [
        Reflector,
        ReleaseOperationGuard,
        ReleaseCatalogueGateService,
        {
          provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
          useValue: RELEASE_CATALOGUE_ENTRIES,
        },
        {
          provide: ReleaseDisableStateService,
          useValue: { isDisabledFresh: () => Promise.resolve(false) },
        },
        {
          provide: ReleaseCatalogueAdmissionService,
          useValue: { admittedOperationIds: () => Promise.resolve(new Set()) },
        },
      ],
    }).compile();
    guard = module.get(ReleaseOperationGuard);
    process.env.NODE_ENV = 'production';
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterAll(async () => {
    await module.close();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    jest.restoreAllMocks();
  });

  it.each([
    ['J100', 'GET /api/v1/finance/subscription-plans'],
    ['J106', 'POST /api/v1/finance/invoices'],
    ['J106', 'POST /api/v1/financial/invoices'],
    ['J109', 'GET /api/v1/finance/procurement/orders'],
    ['J110', 'GET /api/v1/finance/procurement/suppliers'],
    ['J175', 'POST /api/v1/finance/fund-allocations'],
    ['J196', 'POST /api/v1/finance/mandates'],
    ['J196', 'POST /api/v1/finance/payouts'],
    ['J196', 'POST /api/v1/finance/payment-prompts'],
    ['J196', 'POST /api/v1/finance/tokenization/sessions'],
  ])('%s: %s is compiled but explicitly unavailable', async (_id, binding) => {
    const matches = routes.filter((route) => route.binding === binding);
    expect(matches).toHaveLength(1);
    await expect(
      guard.canActivate(routeContext(matches[0])),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      status: 404,
    });
  });

  it.each([
    'POST /api/v1/finance/obligation-batches',
    'POST /api/v1/finance/obligation-batches/:id/resume',
  ])(
    'J106: typed %s defers but cannot grant release authority',
    async (binding) => {
      const matches = routes.filter((route) => route.binding === binding);
      expect(matches).toHaveLength(1);
      const context = routeContext(matches[0]);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      // Typing is not admission: without an installed authority the earlier
      // global admission guard contains even these catalogued operations.
      await expect(
        Promise.resolve().then(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
        ),
      ).rejects.toMatchObject({
        status: 503,
        response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
      });
    },
  );

  it.each([
    ['J100', 'POST /api/v1/finance/subscription-plans'],
    ['J106', 'POST /api/v1/finance/invoice-items'],
    ['J109', 'POST /api/v1/finance/procurement/orders'],
    ['J110', 'POST /api/v1/finance/procurement/suppliers'],
    ['J175', 'POST /api/v1/finance/restricted-funds'],
    ['J196', 'POST /api/v1/finance/provider-operation-decisions'],
  ])('%s: no speculative creator is registered at %s', (_id, binding) => {
    expect(routes.filter((route) => route.binding === binding)).toEqual([]);
    expect(unregisteredRouteRefusal()).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      status: 404,
      message: 'This operation is not available.',
    });
  });
});
