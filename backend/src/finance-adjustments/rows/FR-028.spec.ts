import 'reflect-metadata';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  Controller,
  Delete,
  Logger,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  LEGACY_FINANCE_WRITERS,
  findLegacyFinanceWriter,
  legacyFinanceWritersDisposed,
  normaliseLegacyFinancePath,
} from '../finance-legacy-writers.inventory';
import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  isFinanceAdjustmentsOperationAdmitted,
} from '../finance-adjustments.catalogue';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments-admission.guard';
import {
  LegacyFinanceWriterGuard,
  resolveLegacyFinanceRoute,
} from '../legacy/legacy-finance-writer.guard';
import {
  LEGACY_FINANCE_WRITER_KEY,
  LegacyFinanceWriterRoute,
} from '../legacy/legacy-finance-writer.decorator';
import { FinancePaymentsExtraController } from '../../finance/finance-payments-extra.controller';
import { FinancePaymentsController } from '../../finance/finance-payments.controller';
import { FinanceReconciliationController } from '../../finance/finance-reconciliation.controller';
import { FinanceStudentFinanceController } from '../../finance/finance-student-finance.controller';
import { FinanceDashboardController } from '../../finance/finance-dashboard.controller';
import { PaymentsGatewayController } from '../../finance/payments-gateway.controller';
import { ReconciliationService } from '../../finance/reconciliation.service';
import { LegacyPaymentEditDisposition } from '../../finance/payment-edit-disposition.helper';
import { FinanceCollectionCapabilityService } from '../../finance-collection/finance-collection-capability.service';
import { FinanceLedgerAllocationService } from '../../finance-collection/ledger/ledger-allocation.service';

const srcRoot = path.resolve(__dirname, '../..');
const DECORATOR = '@LegacyFinanceWriterRoute()';

function controllers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory())
      return name === 'finance-adjustments' ? [] : controllers(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

type Handler = {
  controller: string;
  method: string;
  route: string;
  decorated: boolean;
};

/** Every POST/PATCH/DELETE handler in the legacy finance controllers. */
function writeHandlers(): Handler[] {
  const out: Handler[] = [];
  for (const dir of ['finance', 'financial']) {
    for (const file of controllers(path.join(srcRoot, dir))) {
      const text = readFileSync(file, 'utf8');
      const classPath = /@Controller\(\s*'([^']*)'\s*\)/.exec(text)?.[1] ?? '';
      for (const m of text.matchAll(
        /@(Post|Patch|Delete)\(\s*'([^']*)'\s*\)/g,
      )) {
        // The decorator block runs from the HTTP decorator to the method line.
        const rest = text.slice((m.index ?? 0) + m[0].length);
        const sig = /\n {2}(?:async )?[A-Za-z_]\w*\s*\(/.exec(rest);
        const block = sig ? rest.slice(0, sig.index) : rest;
        out.push({
          controller: path.basename(file),
          method: m[1].toUpperCase(),
          route: normaliseLegacyFinancePath(`${classPath}/${m[2]}`),
          // LIVE writers pass their success status: @LegacyFinanceWriterRoute(201).
          decorated: /@LegacyFinanceWriterRoute\((200|201)?\)/.test(block),
        });
      }
    }
  }
  return out;
}

const MONEY_ROUTE =
  /payments|refunds|reconciliation|reconcile|credit-notes|payment-plans/;

/**
 * Write handlers that match MONEY_ROUTE but are deliberately not school-fee
 * legacy writers in the FR-028 inventory. Each carries its reason; a new
 * money-shaped handler that is neither here nor inventoried fails the test.
 */
const NOT_INVENTORIED: Record<string, string> = {
  'POST /finance/payments/verify-receipt':
    'read-only receipt-number uniqueness check (spec inventory, no write)',
  'POST /finance/invoices/:id/payments':
    'platform subscription invoice, not school-fee money',
  'POST /internal/stripe/reconcile-subscription':
    'platform subscription settlement, not school-fee money',
  'POST /finance/payments/:id/reversals':
    'school-fee writer missing from the spec inventory: OQ-S18-LEGACY-002',
  'POST /finance/subscription-payments/stripe/intent':
    'platform subscription payment initiation, not school-fee money',
  'POST /finance/subscription-payments/mpesa/initiate':
    'platform subscription payment initiation, not school-fee money',
  'POST /finance/operations/:id/reconcile':
    'feature 75 provider-operation status query: transitions provider_operation state only, never writes payments, invoices, refunds or credit_notes',
};

function context(controller: object, handler: object): ExecutionContext {
  return {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

@Controller('finance')
class ProbeController {
  @Post('payments/mtn/initiate')
  @LegacyFinanceWriterRoute()
  mtn() {}

  @Post('payments/airtel/initiate')
  @LegacyFinanceWriterRoute()
  airtel() {}

  @Patch('payments/:id')
  @LegacyFinanceWriterRoute()
  update() {}

  @Delete('refunds/:id')
  @LegacyFinanceWriterRoute()
  remove() {}

  @Post('payments/not-on-inventory')
  @LegacyFinanceWriterRoute()
  stray() {}
}

class FirstGuardProbe {
  canActivate() {
    return true;
  }
}

@Controller('finance')
class OrderProbeController {
  @Post('payments/mtn/initiate')
  @UseGuards(FirstGuardProbe)
  @LegacyFinanceWriterRoute()
  mtn() {}
}

function expectDisabled(run: () => unknown): void {
  let caught: unknown;
  try {
    run();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(
    ErrorCode.RELEASE_OPERATION_DISABLED,
  );
  expect((caught as DomainException).getStatus()).toBe(404);
}

describe('FR-028 ledger is the only school-fee money write contract', () => {
  afterEach(() => jest.restoreAllMocks());

  it('no inventoried writer stays LIVE, so legacyFinanceWritersDisposed() is true and the no-profile catalogue still admits nothing', () => {
    expect(
      LEGACY_FINANCE_WRITERS.filter((w) => w.disposition === 'LIVE'),
    ).toEqual([]);
    expect(legacyFinanceWritersDisposed()).toBe(true);
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(isFinanceAdjustmentsOperationAdmitted(op, true)).toBe(false);
    }
  });

  it('provider initiation (MTN, Airtel) is DISABLED with Feature 19', () => {
    for (const p of [
      '/finance/payments/mtn/initiate',
      '/finance/payments/airtel/initiate',
    ]) {
      expect(findLegacyFinanceWriter('POST', p)?.disposition).toBe('DISABLED');
    }
  });

  it('inventory entries are unique by method and path', () => {
    const keys = LEGACY_FINANCE_WRITERS.map((w) => `${w.method} ${w.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('every money-writing finance handler is on the inventory by method and path', () => {
    const inventory = new Set(
      LEGACY_FINANCE_WRITERS.map((w) => `${w.method} ${w.path}`),
    );
    const missing = writeHandlers()
      .filter((h) => MONEY_ROUTE.test(h.route))
      .map((h) => `${h.method} ${h.route}`)
      .filter((k) => !inventory.has(k) && !(k in NOT_INVENTORIED));
    expect(missing).toEqual([]);
  });

  it('every inventoried route exists in its named controller and carries the decorator', () => {
    const handlers = writeHandlers();
    const problems = LEGACY_FINANCE_WRITERS.flatMap((w) => {
      const h = handlers.find(
        (x) => x.method === w.method && x.route === w.path,
      );
      if (!h) return [`${w.method} ${w.path}: no handler`];
      if (h.controller !== w.controller)
        return [`${w.method} ${w.path}: in ${h.controller}`];
      return h.decorated ? [] : [`${w.method} ${w.path}: decorator missing`];
    });
    expect(problems).toEqual([]);
  });

  it('only inventoried handlers carry the decorator (no stray fail-closed routes)', () => {
    const stray = writeHandlers()
      .filter((h) => h.decorated && !findLegacyFinanceWriter(h.method, h.route))
      .map((h) => `${h.method} ${h.route}`);
    expect(stray).toEqual([]);
  });

  it('resolves the route identity from Nest metadata, not the request', () => {
    expect(
      resolveLegacyFinanceRoute(
        ProbeController,
        ProbeController.prototype.update,
      ),
    ).toEqual({
      method: 'PATCH',
      path: '/finance/payments/:id',
    });
    expect(
      Reflect.getMetadata(
        LEGACY_FINANCE_WRITER_KEY,
        ProbeController.prototype.mtn,
      ),
    ).toBe(true);
  });

  it('the guard denies DISABLED routes with the registered disabled response', () => {
    const guard = new LegacyFinanceWriterGuard();
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.mtn),
      ),
    );
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.airtel),
      ),
    );
    // FR-029: the withdraw/delete route is DISABLED (append-only, reject instead).
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.remove),
      ),
    );
  });

  it('the guard passes LIVE routes through to their existing guards', () => {
    const guard = new LegacyFinanceWriterGuard();
    expect(
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.update),
      ),
    ).toBe(true);
  });

  it('a decorated handler with no inventory entry fails closed', () => {
    const guard = new LegacyFinanceWriterGuard();
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.stray),
      ),
    );
    class Bare {
      handler() {}
    }
    expectDisabled(() =>
      guard.canActivate(context(Bare, Bare.prototype.handler)),
    );
  });

  it('the denial log carries only the route template and a reason code', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const guard = new LegacyFinanceWriterGuard();
    expect(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.mtn),
      ),
    ).toThrow();
    const entry = JSON.parse(String(warn.mock.calls[0][0])) as Record<
      string,
      unknown
    >;
    expect(entry).toEqual({
      event: 'finance.access.denied',
      operationId: 'legacy:POST /finance/payments/mtn/initiate',
      reason: 'legacy_disabled',
    });
  });

  it('placed last, the decorator registers its guard before other method guards', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrderProbeController.prototype.mtn,
    ) as unknown[];
    expect(guards[0]).toBe(LegacyFinanceWriterGuard);
    expect(guards).toContain(FirstGuardProbe);
  });

  it('a LIVE writer publishes its 2xx next to the disabled 404; a DISABLED writer publishes only the 404', () => {
    @Controller('probe-live')
    class LiveProbeController {
      @Post('live')
      @LegacyFinanceWriterRoute(201)
      live(): void {}

      @Post('off')
      @LegacyFinanceWriterRoute()
      off(): void {}
    }
    const responses = (name: 'live' | 'off') =>
      Object.keys(
        Reflect.getMetadata(
          'swagger/apiResponse',
          LiveProbeController.prototype[name],
        ) ?? {},
      );
    expect(responses('live').sort()).toEqual(['201', '404']);
    expect(responses('off')).toEqual(['404']);
  });

  it('the real provider-initiation handlers place the decorator last (guard runs first)', () => {
    const file = readFileSync(
      path.join(srcRoot, 'finance/finance-gateway-payments.controller.ts'),
      'utf8',
    );
    for (const name of ['mtn', 'airtel']) {
      expect(file).toMatch(
        new RegExp(`${DECORATOR.replace(/[()]/g, '\\$&')}\\n {2}${name}\\(`),
      );
    }
  });
});

/**
 * FR-028 R4: the last ten LIVE legacy fee writers.
 *
 * Each row is proved against the REAL controller class and handler (route
 * metadata and the real guard binding), never a probe controller:
 *  - a DISABLED row answers the registered 404 before its handler can run;
 *  - a DELEGATED row reaches the feature-18 ledger operation and every legacy
 *    money table write is asserted unused.
 */
const R4_TENANT = '11111111-1111-4111-8111-111111111111';
const R4_ACTOR = '22222222-2222-4222-8222-222222222222';
const R4_SCHOOL = '33333333-3333-4333-8333-333333333333';
const R4_STUDENT = '44444444-4444-4444-8444-444444444444';
const R4_PAYMENT = '55555555-5555-4555-8555-555555555555';
const R4_INVOICE = '66666666-6666-4666-8666-666666666666';
const R4_SETTLEMENT = '77777777-7777-4777-8777-777777777777';
const R4_CORRECTION = '88888888-8888-4888-8888-888888888888';

/** Request identity the controllers resolve and fail closed on. */
const R4_CALLER = {
  user: { sub: R4_ACTOR, tenant_id: R4_TENANT },
  tenantId: R4_TENANT,
};

type LegacyRouteRow = {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly controller: { prototype: object };
  readonly handler: string;
};

const R4_DISABLED_ROWS: readonly LegacyRouteRow[] = [
  {
    name: 'POST /finance/payments/pending',
    method: 'POST',
    path: '/finance/payments/pending',
    controller: FinancePaymentsExtraController,
    handler: 'createPending',
  },
  {
    name: 'POST /finance/payments/:id/reconcile',
    method: 'POST',
    path: '/finance/payments/:id/reconcile',
    controller: FinancePaymentsController,
    handler: 'reconcilePayment',
  },
  {
    name: 'POST /finance/reconciliation/auto-match',
    method: 'POST',
    path: '/finance/reconciliation/auto-match',
    controller: FinanceReconciliationController,
    handler: 'autoMatchPayments',
  },
  {
    name: 'POST /finance/credit-notes/:creditNoteId/apply',
    method: 'POST',
    path: '/finance/credit-notes/:creditNoteId/apply',
    controller: FinanceReconciliationController,
    handler: 'applyCreditNote',
  },
  {
    name: 'POST /finance/payment-plans',
    method: 'POST',
    path: '/finance/payment-plans',
    controller: FinanceStudentFinanceController,
    handler: 'createPaymentPlan',
  },
  {
    name: 'PATCH /finance/payment-plans/:planId/installments/:installmentId',
    method: 'PATCH',
    path: '/finance/payment-plans/:planId/installments/:installmentId',
    controller: FinanceDashboardController,
    handler: 'recordInstallmentPayment',
  },
  {
    name: 'POST /payments/bank/initiate',
    method: 'POST',
    path: '/payments/bank/initiate',
    controller: PaymentsGatewayController,
    handler: 'bankInitiate',
  },
];

type TracedHandler = {
  readonly handler: object;
  readonly reached: jest.Mock;
  readonly restore: () => void;
};

/**
 * Replace the real handler with a metadata-preserving wrapper so the test can
 * observe whether the request ever reached the handler body (the "domain read"
 * the guard must pre-empt). Restored by the caller in `finally`.
 */
function traceHandler(row: LegacyRouteRow): TracedHandler {
  const proto = row.controller.prototype;
  const original = Reflect.get(proto, row.handler) as object;
  const run = original as (...args: unknown[]) => unknown;
  const reached = jest.fn();
  const wrapper = function (this: unknown, ...args: unknown[]): unknown {
    reached();
    return run.apply(this, args);
  };
  for (const key of Reflect.getOwnMetadataKeys(original)) {
    Reflect.defineMetadata(key, Reflect.getOwnMetadata(key, original), wrapper);
  }
  Reflect.set(proto, row.handler, wrapper);
  return {
    handler: wrapper,
    reached,
    restore: () => Reflect.set(proto, row.handler, original),
  };
}

/** Every legacy money-table write the delegated rows must leave untouched. */
function legacyMoneyWrites() {
  const write = () => jest.fn();
  const payments = { create: write(), update: write(), updateMany: write() };
  const invoices = { create: write(), update: write(), updateMany: write() };
  const refunds = { create: write(), update: write(), updateMany: write() };
  const creditNotes = { create: write(), update: write(), updateMany: write() };
  return {
    payments,
    invoices,
    refunds,
    credit_notes: creditNotes,
    writes: [
      ...Object.values(payments),
      ...Object.values(invoices),
      ...Object.values(refunds),
      ...Object.values(creditNotes),
    ],
  };
}

function editDispositionPrisma() {
  const legacy = legacyMoneyWrites();
  const prisma = {
    ...legacy,
    access_grants: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'grant-1',
          organization_id: R4_SCHOOL,
          role: 'finance_preparer',
        },
      ]),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: R4_SCHOOL, type: 'school', is_active: true, archived_at: null },
        ]),
    },
    payments: {
      ...legacy.payments,
      findFirst: jest.fn().mockResolvedValue({
        id: R4_PAYMENT,
        receipt_number: 'RCPT-R4',
        payment_reference: 'PAYREF-R4',
        student_id: R4_STUDENT,
        currency: 'KES',
      }),
    },
    ledger_settlements: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: R4_SETTLEMENT, amount_minor: 150000n, currency: 'KES' },
        ]),
    },
    ledger_corrections: {
      aggregate: jest.fn().mockResolvedValue({
        _count: { _all: 0 },
        _sum: { amount_minor: null },
      }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  return { prisma, writes: legacy.writes };
}

function allocationPrisma() {
  const legacy = legacyMoneyWrites();
  const prisma = {
    ...legacy,
    collection_settlements: {
      findFirst: jest.fn().mockResolvedValue({
        id: R4_SETTLEMENT,
        amount: '500.00',
        currency: 'KES',
      }),
    },
  };
  return { prisma, writes: legacy.writes };
}

function allocationGraph() {
  const capability = {
    organizationsWith: jest.fn().mockResolvedValue([R4_SCHOOL]),
  };
  const allocate = jest.fn().mockResolvedValue({
    settlement: { settlement_id: R4_SETTLEMENT },
    allocations: [],
    replayed: false,
  });
  const known: Record<string, unknown> = {
    [FinanceCollectionCapabilityService.name]: capability,
    [FinanceLedgerAllocationService.name]: { allocate },
  };
  const moduleRef = {
    get: jest.fn((token: { name: string }) => {
      const found = known[token.name];
      if (!found) throw new Error('provider not found');
      return found;
    }),
  };
  return { moduleRef, capability, allocate };
}

describe('FR-028 R4 each remaining legacy fee writer is disposed', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(R4_DISABLED_ROWS)(
    '$name answers 404 RELEASE.OPERATION.DISABLED before its handler runs',
    (row) => {
      const traced = traceHandler(row);
      try {
        expect(
          resolveLegacyFinanceRoute(row.controller, traced.handler),
        ).toEqual({ method: row.method, path: row.path });
        expect(findLegacyFinanceWriter(row.method, row.path)?.disposition).toBe(
          'DISABLED',
        );
        const guards = Reflect.getMetadata(
          GUARDS_METADATA,
          traced.handler,
        ) as unknown[];
        expect(guards[0]).toBe(LegacyFinanceWriterGuard);
        expectDisabled(() =>
          new LegacyFinanceWriterGuard().canActivate(
            context(row.controller, traced.handler),
          ),
        );
        expect(traced.reached).not.toHaveBeenCalled();
      } finally {
        traced.restore();
      }
    },
  );

  it('PATCH /finance/payments/:id prepares an appended ledger correction and writes no legacy money table', async () => {
    const { prisma, writes } = editDispositionPrisma();
    const corrections = {
      prepare: jest.fn().mockResolvedValue({ id: R4_CORRECTION }),
    };
    const disposition = new LegacyPaymentEditDisposition(
      prisma as never,
      corrections as never,
    );
    const controller = new FinancePaymentsExtraController(
      null as never,
      null as never,
      null as never,
      disposition,
    );
    const handler = Reflect.get(
      FinancePaymentsExtraController.prototype,
      'updatePayment',
    ) as object;
    expect(
      new LegacyFinanceWriterGuard().canActivate(
        context(FinancePaymentsExtraController, handler),
      ),
    ).toBe(true);

    const result = await controller.updatePayment(
      R4_CALLER as never,
      R4_PAYMENT,
      { status: 'cancelled' },
    );

    expect(result).toEqual({ id: R4_CORRECTION });
    expect(corrections.prepare).toHaveBeenCalledTimes(1);
    expect(corrections.prepare.mock.calls[0][0]).toMatchObject({
      tenantId: R4_TENANT,
      organizationId: R4_SCHOOL,
      actorId: R4_ACTOR,
      operationId: 'finance.correction.prepare',
    });
    expect(corrections.prepare.mock.calls[0][1]).toMatchObject({
      source_id: R4_SETTLEMENT,
      kind: 'reversal',
      amount: '1500.00',
      currency: 'KES',
    });
    for (const write of writes) expect(write).not.toHaveBeenCalled();
  });

  const allocationRows = [
    {
      name: 'POST /finance/reconciliation',
      handler: 'reconcilePaymentManual',
      dto: {
        paymentId: R4_PAYMENT,
        invoiceId: R4_INVOICE,
        amount: '120.50',
      },
      amount: '120.50',
    },
    {
      name: 'POST /finance/reconciliation/match',
      handler: 'matchPayment',
      dto: { paymentId: R4_PAYMENT, invoiceId: R4_INVOICE },
      amount: '500.00',
    },
  ] as const;

  it.each(allocationRows)(
    '$name appends a ledger allocation and writes no legacy money table',
    async (row) => {
      const { prisma, writes } = allocationPrisma();
      const graph = allocationGraph();
      const service = new ReconciliationService(
        prisma as never,
        null as never,
        null as never,
        null as never,
        graph.moduleRef as never,
      );
      const controller = new FinanceReconciliationController(
        service,
        null as never,
      );
      const handler = Reflect.get(
        FinanceReconciliationController.prototype,
        row.handler,
      ) as object;
      expect(
        new LegacyFinanceWriterGuard().canActivate(
          context(FinanceReconciliationController, handler),
        ),
      ).toBe(true);

      const run = Reflect.get(controller, row.handler) as (
        ...args: unknown[]
      ) => Promise<unknown>;
      await run.call(controller, R4_CALLER, row.dto);

      expect(graph.allocate).toHaveBeenCalledTimes(1);
      const [settlementId, tenantId, scope, actorId, dto] =
        graph.allocate.mock.calls[0];
      expect(settlementId).toBe(R4_SETTLEMENT);
      expect(tenantId).toBe(R4_TENANT);
      expect(scope).toEqual({
        tenantWide: false,
        organizationIds: [R4_SCHOOL],
      });
      expect(actorId).toBe(R4_ACTOR);
      expect(dto).toMatchObject({
        currency: 'KES',
        lines: [{ obligation_id: R4_INVOICE, amount: row.amount }],
      });
      expect(dto.intent_id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      for (const write of writes) expect(write).not.toHaveBeenCalled();
    },
  );

  it('every inventoried writer is DELEGATED or DISABLED and legacyFinanceWritersDisposed() is true', () => {
    expect(
      LEGACY_FINANCE_WRITERS.filter((w) => w.disposition === 'LIVE'),
    ).toEqual([]);
    expect(legacyFinanceWritersDisposed(LEGACY_FINANCE_WRITERS)).toBe(true);
    expect(legacyFinanceWritersDisposed()).toBe(true);
  });

  it('its only consumer, the admission guard, still refuses every operation with the no-profile release set', async () => {
    const reflector = {
      get: jest.fn(() => 'finance.settlement.record_manual'),
    };
    const guard = new FinanceAdjustmentsAdmissionGuard(
      reflector as never,
      null as never,
    );
    await expect(
      guard.canActivate({ getHandler: () => ({}) } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
  });
});
