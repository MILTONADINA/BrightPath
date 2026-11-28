import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceRefundsController } from '../../finance/finance-refunds.controller';
import { FinanceRefundsWorkflowController } from '../../finance/finance-refunds-workflow.controller';
import { PaymentsGatewayController } from '../../finance/payments-gateway.controller';
import { StripeRefundDto } from '../../finance/dto/payments-gateway.dto';
import {
  LegacyFullRefundRequestDto,
  LegacyRefundRequestDto,
} from '../../finance/dto/legacy-refund-request.dto';
import {
  LEGACY_FINANCE_WRITERS,
  findLegacyFinanceWriter,
  legacyFinanceWritersDisposed,
  type LegacyWriterDisposition,
} from '../finance-legacy-writers.inventory';
import {
  LegacyFinanceWriterGuard,
  resolveLegacyFinanceRoute,
} from '../legacy/legacy-finance-writer.guard';
import {
  LegacyRouteContext,
  type LegacyRouteController,
  type LegacyRouteHandler,
} from '../../finance/legacy-route-context.spec-helper';

/**
 * FR-028 refund-route dispositions / FR-029 / BP-FIN-REFUND-DELEGATION-AC-001.
 *
 * The seven refund writers are the part of FR-028's inventory that FR-029
 * owns: five DELEGATED to the one ledger refund operation and two DISABLED
 * (the withdraw/delete and the provider refund). Each row below is proven
 * against the REAL controller metadata (the resolved route, the inventory
 * disposition and the guard's answer), not against a copied table.
 */

interface RefundRow {
  readonly method: 'POST' | 'DELETE';
  readonly path: string;
  readonly controller: LegacyRouteController;
  readonly handler: LegacyRouteHandler;
  readonly disposition: LegacyWriterDisposition;
}

const REFUND_ROWS: readonly RefundRow[] = [
  {
    method: 'POST',
    path: '/finance/refunds',
    controller: FinanceRefundsController,
    handler: FinanceRefundsController.prototype.createRefund,
    disposition: 'DELEGATED',
  },
  {
    method: 'POST',
    path: '/finance/refunds/full',
    controller: FinanceRefundsController,
    handler: FinanceRefundsController.prototype.createFullRefund,
    disposition: 'DELEGATED',
  },
  {
    method: 'POST',
    path: '/finance/refunds/:id/approve',
    controller: FinanceRefundsWorkflowController,
    handler: FinanceRefundsWorkflowController.prototype.approveRefund,
    disposition: 'DELEGATED',
  },
  {
    method: 'POST',
    path: '/finance/refunds/:id/reject',
    controller: FinanceRefundsWorkflowController,
    handler: FinanceRefundsWorkflowController.prototype.rejectRefund,
    disposition: 'DELEGATED',
  },
  {
    method: 'POST',
    path: '/finance/refunds/:id/process',
    controller: FinanceRefundsWorkflowController,
    handler: FinanceRefundsWorkflowController.prototype.processRefund,
    disposition: 'DELEGATED',
  },
  {
    method: 'DELETE',
    path: '/finance/refunds/:id',
    controller: FinanceRefundsWorkflowController,
    handler: FinanceRefundsWorkflowController.prototype.deleteRefund,
    disposition: 'DISABLED',
  },
  {
    method: 'POST',
    path: '/payments/stripe/refund',
    controller: PaymentsGatewayController,
    handler: PaymentsGatewayController.prototype.stripeRefund,
    disposition: 'DISABLED',
  },
];

function context(
  controller: LegacyRouteController,
  handler: LegacyRouteHandler,
): LegacyRouteContext {
  return new LegacyRouteContext(controller, handler);
}

describe('FR-029 the seven refund writers have the specified disposition', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is five DELEGATED and two DISABLED', () => {
    const delegated = REFUND_ROWS.filter((r) => r.disposition === 'DELEGATED');
    const disabled = REFUND_ROWS.filter((r) => r.disposition === 'DISABLED');
    expect(delegated).toHaveLength(5);
    expect(disabled).toHaveLength(2);
    expect(disabled.map((r) => `${r.method} ${r.path}`)).toEqual([
      'DELETE /finance/refunds/:id',
      'POST /payments/stripe/refund',
    ]);
  });

  it('resolves each real handler to its inventoried route with that disposition', () => {
    for (const row of REFUND_ROWS) {
      const route = resolveLegacyFinanceRoute(row.controller, row.handler);
      expect(route).toEqual({ method: row.method, path: row.path });
      expect(findLegacyFinanceWriter(row.method, row.path)?.disposition).toBe(
        row.disposition,
      );
    }
  });

  it('binds LegacyFinanceWriterGuard first on every refund handler', () => {
    for (const row of REFUND_ROWS) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        row.handler,
      ) as unknown[];
      expect(guards[0]).toBe(LegacyFinanceWriterGuard);
    }
  });

  it('the two DISABLED writers answer 404 before any domain read', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new LegacyFinanceWriterGuard();
    expect(
      Array.from(REFUND_ROWS.filter((r) => r.disposition === 'DISABLED'))
        .length,
    ).toBeGreaterThan(0);
    for (const row of REFUND_ROWS.filter((r) => r.disposition === 'DISABLED')) {
      expect(() =>
        guard.canActivate(context(row.controller, row.handler)),
      ).toThrow(DomainException);
      let caught: unknown;
      try {
        guard.canActivate(context(row.controller, row.handler));
      } catch (error) {
        caught = error;
      }
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect((caught as DomainException).getStatus()).toBe(404);
    }
  });

  it('the five DELEGATED writers reach their handler instead of the disabled answer', () => {
    const guard = new LegacyFinanceWriterGuard();
    expect(
      Array.from(REFUND_ROWS.filter((r) => r.disposition === 'DELEGATED'))
        .length,
    ).toBeGreaterThan(0);
    for (const row of REFUND_ROWS.filter(
      (r) => r.disposition === 'DELEGATED',
    )) {
      expect(guard.canActivate(context(row.controller, row.handler))).toBe(
        true,
      );
    }
  });

  it('no refund row stays LIVE, and every FR-028 legacy writer is disposed', () => {
    const refundKeys = new Set(REFUND_ROWS.map((r) => `${r.method} ${r.path}`));
    const remainingLive = LEGACY_FINANCE_WRITERS.filter(
      (w) =>
        w.disposition === 'LIVE' && refundKeys.has(`${w.method} ${w.path}`),
    );
    expect(remainingLive).toEqual([]);
    // FR-028 R4 disposed the remaining fee writers (reconciliation, credit
    // notes, payment plans …), so the inventory no longer blocks the ledger;
    // admission is still decided by the signed profile and acceptance cells.
    expect(legacyFinanceWritersDisposed()).toBe(true);
  });
});

// INV-CONTRACT-032: the delegated writers still answer 400 (invalid body or
// idempotency key, malformed {id}), so the released 400 stays published; the
// disabled delete keeps the released string type on its {id} parameter.
describe('FR-029 refund writers keep the released error and parameter contract', () => {
  it('each DELEGATED refund writer documents its 400 response', () => {
    const delegated = REFUND_ROWS.filter((r) => r.disposition === 'DELEGATED');
    // The loop below proves nothing if no writer is delegated.
    expect(delegated.length).toBeGreaterThan(0);
    for (const row of delegated) {
      const responses = Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        row.handler,
      ) as Record<string, { description?: string }>;
      expect(responses['400']?.description).toEqual(expect.any(String));
    }
  });

  it('the disabled DELETE types its {id} path parameter as a string', () => {
    const params = Reflect.getMetadata(
      DECORATORS.API_PARAMETERS,
      FinanceRefundsWorkflowController.prototype.deleteRefund,
    ) as Array<{ name: string; in: string; type?: unknown }>;
    const id = params.find((p) => p.name === 'id' && p.in === 'path');
    expect(id?.type).toBe(String);
  });

  // INV-SEC-008 / FR-029: the disabled route reads neither the header nor the
  // body, so it publishes neither (the removal is a reviewed gate [63]
  // exception); the released schema stays a published component.
  it('the disabled Stripe refund publishes no header and no body it never reads', () => {
    const handler = PaymentsGatewayController.prototype.stripeRefund;
    const params = (Reflect.getMetadata(DECORATORS.API_PARAMETERS, handler) ??
      []) as Array<{ name: string; in: string }>;
    expect(params.find((p) => p.in === 'header')).toBeUndefined();
    expect(params.find((p) => p.in === 'body')).toBeUndefined();
    const extraModels = Reflect.getMetadata(
      DECORATORS.API_EXTRA_MODELS,
      handler,
    ) as unknown[];
    expect(extraModels).toContain(StripeRefundDto);
  });

  it('both legacy refund DTOs publish payment_id without a format', () => {
    for (const dto of [LegacyRefundRequestDto, LegacyFullRefundRequestDto]) {
      const property = Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        dto.prototype,
        'payment_id',
      ) as { format?: string };
      expect(property.format).toBeUndefined();
    }
  });
});
