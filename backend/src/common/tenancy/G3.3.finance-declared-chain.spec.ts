/**
 * PREFLIGHT G3.3 (docs/evidence/preflight-g3-3-revocation-a-20261202.md, finding 4):
 * the finance guards the first-half spec does not run, exercised in the order
 * each finance route DECLARES them.
 *
 * Each finance-collection family (one per controller) gets one test. For every
 * route of the family, the declared guard list is walked in order with the
 * real FinanceCollectionOperationContractGuard, FinanceCollectionApplicabilityGuard
 * and FinanceCollectionCapabilityGuard, over an empty grant store (the release
 * set is the compiled EMPTY set). The walk stops at the first refusal, as Nest
 * does. The outcome per route is pinned.
 *
 * NOT RUN: SupabaseGuard. It authenticates through passport 'jwt' (a verified
 * bearer token and SupabaseStrategy) or through the BFF intake principal, which
 * only the real BffRequestIntakeGuard can register (a private WeakMap). Neither
 * fixture exists at this layer, so the walk records SupabaseGuard as NOT_RUN and
 * assumes it admits. The outcomes below are therefore conditional on
 * authentication succeeding.
 *
 * Variants (the declared lists, pinned): A = Contract > Supabase > Applicability
 * > Capability; B = Supabase > Applicability > Capability; C = Contract >
 * Supabase > Capability (no applicability guard declared).
 *
 * Trace: features/feature-19-finance-collection.md FR-001/003/005/008
 * (BP-GLOBAL-AC-003/004/013, BP-RELEASE-AC-001). This is supplemental
 * guard-boundary evidence, not a complete feature-row or Gate [28] receipt.
 */
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DomainException } from '../errors/domain.exception';
import { FinanceCollectionOperationContractGuard } from '../../finance-collection/contracts/finance-collection-operation-contract.guard';
import { FinanceCollectionApplicabilityGuard } from '../../finance-collection/applicability/finance-collection-applicability.guard';
import { FinanceCollectionCapabilityGuard } from '../../finance-collection/finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../../finance-collection/finance-collection-capability.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';

const SUPABASE = 'SupabaseGuard';
const CONTRACT = 'FinanceCollectionOperationContractGuard';
const APPLICABILITY = 'FinanceCollectionApplicabilityGuard';
const CAPABILITY = 'FinanceCollectionCapabilityGuard';

const VARIANT: Record<string, string> = {
  [[CONTRACT, SUPABASE, APPLICABILITY, CAPABILITY].join('>')]: 'A',
  [[SUPABASE, APPLICABILITY, CAPABILITY].join('>')]: 'B',
  [[CONTRACT, SUPABASE, CAPABILITY].join('>')]: 'C',
};

/**
 * [family, binding, declared variant, chain outcome]. Pinned from a run of the
 * walk over every route whose declared guards include FinanceCollectionCapabilityGuard
 * (36 routes, 12 families). 404 RELEASE.OPERATION.DISABLED is the applicability
 * refusal (release set empty); 403 is the capability refusal (no grant).
 */
const PINNED: ReadonlyArray<readonly [string, string, string, string]> = [
  [
    'FinanceDisputeController',
    'GET /api/v1/finance/disputes',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceDisputeController',
    'POST /api/v1/finance/disputes',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceDisputeController',
    'POST /api/v1/finance/disputes/:id/resolution',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceDuePolicyController',
    'GET /api/v1/finance/due-policies/current',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceDuePolicyController',
    'GET /api/v1/finance/due-policies/evaluations/:invoiceId',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceDuePolicyController',
    'POST /api/v1/finance/due-policies',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeItemController',
    'GET /api/v1/finance/fee-items',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeItemController',
    'POST /api/v1/finance/fee-items',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeItemController',
    'POST /api/v1/finance/fee-items/:id/supersede',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyChoicesController',
    'GET /api/v1/finance/fee-policy-choices',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeAdditionsController',
    'POST /api/v1/finance/fee-additions',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeAdditionsController',
    'POST /api/v1/finance/fee-additions/:id/approve',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeAdditionsController',
    'POST /api/v1/finance/fee-additions/:id/withdraw',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeAdditionsController',
    'GET /api/v1/finance/fee-additions',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeReplacementsController',
    'GET /api/v1/finance/fee-replacements/refusals',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeeReplacementsController',
    'POST /api/v1/finance/fee-replacements',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyController',
    'GET /api/v1/finance/fee-policy-drafts',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyController',
    'GET /api/v1/finance/fee-policy-drafts/:id',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyController',
    'PATCH /api/v1/finance/fee-policy-drafts/:id',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyController',
    'POST /api/v1/finance/fee-policy-drafts',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceFeePolicyController',
    'POST /api/v1/finance/fee-policy-drafts/:id/publish',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerAllocationController',
    'GET /api/v1/finance/settlements/:id/allocations',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerAllocationController',
    'POST /api/v1/finance/settlements/:id/allocations',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerCreditController',
    'GET /api/v1/finance/credits',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerCreditController',
    'POST /api/v1/finance/credits',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerCreditController',
    'POST /api/v1/finance/credits/:id/decision',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerReadModelController',
    'GET /api/v1/finance/ledger/obligations/:id/balance',
    'C',
    '403',
  ],
  [
    'FinanceLedgerReadModelController',
    'GET /api/v1/finance/ledger/reconciliation',
    'C',
    '403',
  ],
  [
    'FinanceLedgerReadModelController',
    'GET /api/v1/finance/ledger/settlements/:id/receipt',
    'C',
    '403',
  ],
  [
    'FinanceLedgerReversalController',
    'GET /api/v1/finance/reversals',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerReversalController',
    'POST /api/v1/finance/reversals',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceLedgerReversalController',
    'POST /api/v1/finance/reversals/:id/decision',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceObligationBatchController',
    'GET /api/v1/finance/obligation-batches/:id',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceObligationBatchController',
    'GET /api/v1/finance/obligation-batches/:id/items',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceObligationBatchController',
    'POST /api/v1/finance/obligation-batches',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceObligationBatchController',
    'POST /api/v1/finance/obligation-batches/:id/resume',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceWaiverController',
    'GET /api/v1/finance/waivers',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceWaiverController',
    'POST /api/v1/finance/waivers',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'FinanceWaiverController',
    'POST /api/v1/finance/waivers/:id/decision',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'ProviderIntentController',
    'GET /api/v1/payments/intents/:id',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'ProviderIntentController',
    'POST /api/v1/payments/intents',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'ProviderReconcileController',
    'GET /api/v1/payments/intents',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'ProviderReconcileController',
    'POST /api/v1/payments/intents/:id/reconcile',
    'A',
    '404 RELEASE.OPERATION.DISABLED',
  ],
  [
    'TertiaryAccommodationChargeController',
    'POST /api/v1/tertiary/hostel-allocations/:id/charge',
    'B',
    '404 RELEASE.OPERATION.DISABLED',
  ],
];

/** Empty grant store: every capability read returns no grant (the capability refusal). */
const emptyStore = {
  access_grants: { findMany: () => Promise.resolve([]) },
  access_grant_revocations: { findMany: () => Promise.resolve([]) },
  organizations: { findMany: () => Promise.resolve([]) },
};

/** One fixed client intent for every request in this file (same convention as the sibling specs). */
const IDEM = 'g33-declared-chain-0001';

/** A POST/PATCH needs the idempotency key the contract guard reads; supplied for all. */
const request = (): Record<string, unknown> => ({
  user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
  headers: { 'idempotency-key': IDEM },
  params: {},
  query: {},
  body: {},
});

type Step = { canActivate: (c: ReturnType<typeof routeContext>) => unknown };

/** The declared list in order: the three guards run for real, Supabase is recorded as NOT_RUN. */
async function walk(
  route: CompiledRoute,
  guards: Record<string, Step>,
): Promise<{ variant: string; steps: string[]; outcome: string }> {
  const names = routeGuards(route).map((x) =>
    typeof x === 'function' ? x.name : String(x),
  );
  const steps: string[] = [];
  let outcome = 'ADMIT';
  const req = request();
  for (const name of names) {
    if (name === SUPABASE) {
      steps.push(`${SUPABASE}:NOT_RUN`);
      continue;
    }
    const guard = guards[name];
    if (!guard) throw new Error(`${route.binding}: undeclared guard ${name}`);
    try {
      const admitted = await guard.canActivate(routeContext(route, req));
      if (admitted === false) {
        steps.push(`${name}:403`);
        outcome = '403';
        break;
      }
      steps.push(`${name}:pass`);
    } catch (error) {
      const label =
        error instanceof DomainException
          ? `${error.getStatus()} ${error.code}`
          : error instanceof HttpException
            ? `${error.getStatus()}`
            : String(error);
      steps.push(`${name}:${label}`);
      outcome = label;
      break;
    }
  }
  const variant = VARIANT[names.join('>')] ?? `UNKNOWN(${names.join('>')})`;
  return { variant, steps, outcome };
}

let routes: CompiledRoute[] = [];
let guards: Record<string, Step> = {};
let closeModule: (() => Promise<void>) | undefined;

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  routes = compiled.filter((r) =>
    routeGuards(r).includes(FinanceCollectionCapabilityGuard),
  );
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      FinanceCollectionOperationContractGuard,
      FinanceCollectionApplicabilityGuard,
      FinanceCollectionCapabilityGuard,
      FinanceCollectionCapabilityService,
      { provide: PrismaService, useValue: emptyStore },
      { provide: RELEASE_ADMISSION_SET, useValue: EMPTY_RELEASE_ADMISSION },
    ],
  }).compile();
  closeModule = () => moduleRef.close();
  guards = {
    [CONTRACT]: moduleRef.get(FinanceCollectionOperationContractGuard),
    [APPLICABILITY]: moduleRef.get(FinanceCollectionApplicabilityGuard),
    [CAPABILITY]: moduleRef.get(FinanceCollectionCapabilityGuard),
  };
}, 300_000);

afterAll(async () => {
  await closeModule?.();
  jest.restoreAllMocks();
});

const families = [...new Set(PINNED.map(([family]) => family))];

describe('PREFLIGHT G3.3 finance guards in declared order (SupabaseGuard NOT_RUN; see file header)', () => {
  it('G3.3 the pinned table covers every finance-collection route whose declared guards include the capability guard', () => {
    expect(routes.map((r) => r.binding).sort()).toEqual(
      PINNED.map(([, binding]) => binding).sort(),
    );
  });

  it.each(families.map((f) => [f]))(
    'G3.3 family %s: each route walks its declared guard list in order and is refused at the pinned guard',
    async (family) => {
      const expected = PINNED.filter(([f]) => f === family).map(
        ([, binding, variant, outcome]) => [binding, variant, outcome],
      );
      const actual: string[][] = [];
      for (const r of routes.filter((x) => x.controller.name === family)) {
        const walked = await walk(r, guards);
        const variant = PINNED.find(
          ([, binding]) => binding === r.binding,
        )?.[2];
        const prefix = variant === 'B' ? [] : [`${CONTRACT}:pass`];
        expect(walked.steps).toEqual([
          ...prefix,
          `${SUPABASE}:NOT_RUN`,
          variant === 'C'
            ? `${CAPABILITY}:403`
            : `${APPLICABILITY}:404 RELEASE.OPERATION.DISABLED`,
        ]);
        actual.push([r.binding, walked.variant, walked.outcome]);
      }
      expect([family, actual.sort()]).toEqual([family, expected.sort()]);
    },
  );

  it('G3.3 a false guard result stops the declared walk before the next guard, as Nest does', async () => {
    const route = routes.find(
      (r) => r.controller.name === 'FinanceFeeItemController',
    );
    if (!route) throw new Error('FinanceFeeItemController route missing');
    const contract = jest.fn(() => false);
    const applicability = jest.fn(() => true);
    const capability = jest.fn(() => true);
    expect(
      await walk(route, {
        [CONTRACT]: { canActivate: contract },
        [APPLICABILITY]: { canActivate: applicability },
        [CAPABILITY]: { canActivate: capability },
      }),
    ).toEqual({ variant: 'A', steps: [`${CONTRACT}:403`], outcome: '403' });
    expect(contract).toHaveBeenCalledTimes(1);
    expect(applicability).not.toHaveBeenCalled();
    expect(capability).not.toHaveBeenCalled();
  });

  it('G3.3 the capability guard is reached only by the variant C routes (no applicability guard declared); every other route stops at applicability or contract', async () => {
    const reached: string[] = [];
    for (const r of routes) {
      const walked = await walk(r, guards);
      if (walked.steps.some((s) => s.startsWith(`${CAPABILITY}:`)))
        reached.push(`${walked.variant} ${r.binding}`);
    }
    expect(reached.sort()).toEqual(
      PINNED.filter(([, , v]) => v === 'C')
        .map(([, binding, v]) => `${v} ${binding}`)
        .sort(),
    );
  });
});
