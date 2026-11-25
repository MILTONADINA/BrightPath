import { ConflictException, Logger, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import {
  APPROVER,
  PAYER,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  ledgerStore,
} from '../finance-collection/ledger/ledger.spec-helper';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import { PaymentsGatewayController } from './payments-gateway.controller';
import {
  LegacyFullRefundRequestDto,
  LegacyRefundRequestDto,
} from './dto/legacy-refund-request.dto';
import { LegacyRefundDelegationService } from './legacy-refund-delegation.service';
import { LegacyFinanceWriterGuard } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import type { LegacyRefundCapabilityId } from './legacy-refund-delegation.helper';
import {
  LegacyRouteContext,
  type LegacyRouteController,
  type LegacyRouteHandler,
} from './legacy-route-context.spec-helper';

/**
 * FR-029 part B / BP-PAYMENT-REFUND-001 / BP-FIN-REFUND-DELEGATION-AC-001:
 * the seven legacy refund routes.
 *
 * Five must DELEGATE to the one ledger refund operation (one appended
 * `ledger_adjustments` fact, its idempotency, capability, headroom
 * compare-and-set and audit write) and must never reach the legacy
 * `refunds`/`payments`/`invoices` writers. Two must answer the registered
 * disabled response before any domain read. The controllers here are the REAL
 * ones over the REAL ledger service and the in-memory ledger store; only the
 * capability source and the retired legacy services are doubles, so a route
 * re-pointed at a legacy writer, or a `/process` that approves, fails.
 */

const PAYMENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const callerOf = (actor: string) => ({
  user: { sub: actor, tenant_id: TENANT },
});

function capabilities(granted: { request?: string[]; approve?: string[] }) {
  return {
    organizationsWith: jest.fn(
      async (
        _tenantId: string,
        _actorId: string,
        capability: LegacyRefundCapabilityId,
      ) =>
        capability === 'finance.refund.request'
          ? (granted.request ?? [])
          : (granted.approve ?? []),
    ),
  };
}

function build(granted: { request?: string[]; approve?: string[] } = {}) {
  const store = ledgerStore();
  const caps = capabilities({
    request: [SCHOOL],
    approve: [SCHOOL],
    ...granted,
  });
  const ledger = new FinanceRefundsLedgerService(store.prisma as never);
  const delegation = new LegacyRefundDelegationService(
    store.prisma as never,
    ledger,
    caps,
  );
  const legacyRefunds = {
    create: jest.fn(),
    createFull: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    approve: jest.fn(),
    reject: jest.fn(),
    process: jest.fn(),
    softDelete: jest.fn(),
  };
  const refunds = new FinanceRefundsController(
    legacyRefunds as never,
    delegation,
  );
  const workflow = new FinanceRefundsWorkflowController(delegation);
  return { store, caps, ledger, legacyRefunds, refunds, workflow };
}

function seed(store: ReturnType<typeof ledgerStore>) {
  store.seedPayment({ id: PAYMENT, amount: '1000.00', payment_method: 'cash' });
  store.seedSettlement({
    amount: '1000.00',
    source_payment_id: PAYMENT,
    student_id: STUDENT,
    payer_ref: PAYER,
  });
}

const refundKey = (n: number) => `refund:${PAYMENT}:operation-${n}`;

function body(
  overrides: Partial<LegacyRefundRequestDto> = {},
): LegacyRefundRequestDto {
  return {
    payment_id: PAYMENT,
    amount: '120.00',
    reason: 'Guardian overpaid the term two fee',
    custody_evidence_ref: 'cash-voucher-17',
    ...overrides,
  };
}

function fullBody(): LegacyFullRefundRequestDto {
  return {
    payment_id: PAYMENT,
    reason: 'Guardian withdrew from the term',
    custody_evidence_ref: 'cash-voucher-18',
  };
}

async function expectedCode(
  run: () => Promise<unknown> | unknown,
  code: string,
): Promise<void> {
  let caught: unknown;
  try {
    await run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(code);
}

/** A real Nest execution context over the controller and handler metadata. */
function context(
  controller: LegacyRouteController,
  handler: LegacyRouteHandler,
): LegacyRouteContext {
  return new LegacyRouteContext(controller, handler);
}

function expectDisabled(
  controller: LegacyRouteController,
  handler: LegacyRouteHandler,
): void {
  const guard = new LegacyFinanceWriterGuard();
  expect(() => guard.canActivate(context(controller, handler))).toThrow(
    DomainException,
  );
  let caught: unknown;
  try {
    guard.canActivate(context(controller, handler));
  } catch (error) {
    caught = error;
  }
  expect((caught as DomainException).code).toBe(
    ErrorCode.RELEASE_OPERATION_DISABLED,
  );
  expect((caught as DomainException).getStatus()).toBe(404);
}

describe('FR-029 POST /finance/refunds delegates to the ledger refund', () => {
  it('records one requested refund fact and never writes refunds, payments or invoices', async () => {
    const { store, refunds, legacyRefunds } = build();
    seed(store);
    const result = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    expect(legacyRefunds.create).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      kind: 'refund',
      status: 'requested',
      settlement_id: SETTLEMENT,
      amount: '120.00',
      currency: 'KES',
      destination_kind: 'cash',
      requested_by: PREPARER,
      is_payment: false,
    });
    expect(store.tx.refunds.create).not.toHaveBeenCalled();
    expect(store.tx.payments.create).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    expect(store.audit.create.mock.calls[0][0].data.action).toBe(
      'finance.refund.requested',
    );
  });

  it('refuses a client currency that is not the source settlement currency', async () => {
    const { store, refunds } = build();
    seed(store);
    await expectedCode(
      () =>
        refunds.createRefund(
          callerOf(PREPARER),
          body({ currency: 'USD' }),
          refundKey(1),
        ),
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
    );
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('refuses without the finance.refund.request capability and records nothing', async () => {
    const { store, refunds } = build({ request: [] });
    seed(store);
    await expectedCode(
      () => refunds.createRefund(callerOf(PREPARER), body(), refundKey(1)),
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('refuses a payment with no linked settlement instead of inventing one', async () => {
    const { store, refunds } = build();
    store.seedPayment({ id: PAYMENT, amount: '1000.00' });
    await expectedCode(
      () => refunds.createRefund(callerOf(PREPARER), body(), refundKey(1)),
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('the DTO adapter forbids unknown fields and cannot carry an amount on /full', async () => {
    const withAmount = plainToInstance(LegacyFullRefundRequestDto, {
      payment_id: PAYMENT,
      reason: 'Guardian overpaid the term two fee',
      amount: '1.00',
    });
    const errors = await validate(withAmount, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.flatMap((e) => Object.keys(e.constraints ?? {}))).toContain(
      'whitelistValidation',
    );
    const forgedId = plainToInstance(LegacyRefundRequestDto, {
      payment_id: PAYMENT,
      amount: '1.00',
      reason: 'Guardian overpaid the term two fee',
      settlement_id: SETTLEMENT,
    });
    const forgedErrors = await validate(forgedId, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(
      forgedErrors.flatMap((e) => Object.keys(e.constraints ?? {})),
    ).toContain('whitelistValidation');
  });
});

describe('FR-029 POST /finance/refunds/full requests the server headroom', () => {
  it('requests the remaining headroom and never a client amount', async () => {
    const { store, refunds } = build();
    seed(store);
    const result = await refunds.createFullRefund(
      callerOf(PREPARER),
      fullBody(),
      refundKey(1),
    );
    expect(result.amount).toBe('1000.00');
    expect(result.status).toBe('requested');
  });

  it('replays the committed full refund for the same key after its headroom is spent', async () => {
    const { store, refunds } = build();
    seed(store);
    const first = await refunds.createFullRefund(
      callerOf(PREPARER),
      fullBody(),
      refundKey(1),
    );
    const retry = await refunds.createFullRefund(
      callerOf(PREPARER),
      fullBody(),
      refundKey(1),
    );
    expect(retry.id).toBe(first.id);
    expect(retry.amount).toBe('1000.00');
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });

  it('refuses a key reused for a different full-refund request', async () => {
    const { store, refunds } = build();
    seed(store);
    await refunds.createFullRefund(
      callerOf(PREPARER),
      fullBody(),
      refundKey(1),
    );
    await expectedCode(
      () =>
        refunds.createFullRefund(
          callerOf(PREPARER),
          {
            ...fullBody(),
            reason: 'A different reason under the same key',
          },
          refundKey(1),
        ),
      ErrorCode.FINANCE_INTENT_REUSED,
    );
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });

  it('refuses at zero remaining headroom, never clamping', async () => {
    const { store, refunds } = build();
    seed(store);
    await refunds.createFullRefund(
      callerOf(PREPARER),
      fullBody(),
      refundKey(1),
    );
    await expectedCode(
      () =>
        refunds.createFullRefund(callerOf(PREPARER), fullBody(), refundKey(2)),
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
    );
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });
});

describe('FR-029 refund decisions', () => {
  it('applies only for an actor distinct from the requester', async () => {
    const { store, refunds, workflow } = build();
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    await expectedCode(
      () => workflow.approveRefund(callerOf(PREPARER), requested.id),
      ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
    );
    expect(store.tx.ledger_adjustments.rows[0].status).toBe('requested');
    const applied = await workflow.approveRefund(
      callerOf(APPROVER),
      requested.id,
    );
    expect(applied).toMatchObject({ status: 'applied', approved_by: APPROVER });
    expect(store.tx.refunds.create).not.toHaveBeenCalled();
    expect(store.tx.refunds.updateMany).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
  });

  it('refuses a decision without the finance.refund.approve capability', async () => {
    const { store, refunds, workflow } = build({ approve: [] });
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    await expectedCode(
      () => workflow.approveRefund(callerOf(APPROVER), requested.id),
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(store.tx.ledger_adjustments.rows[0].status).toBe('requested');
  });

  it('rejects a requested refund and releases exactly that reservation', async () => {
    const { store, refunds, workflow } = build();
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    const rejected = await workflow.rejectRefund(
      callerOf(APPROVER),
      requested.id,
    );
    expect(rejected.status).toBe('rejected');
    expect(store.tx.ledger_adjustments.rows[0].status).toBe('rejected');
  });
});

describe('FR-029 POST /finance/refunds/:id/process never approves', () => {
  it('refuses a requested refund and leaves it requested', async () => {
    const { store, refunds, workflow } = build();
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    await expect(
      workflow.processRefund(callerOf(APPROVER), requested.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.tx.ledger_adjustments.rows[0].status).toBe('requested');
    expect(store.audit.create).toHaveBeenCalledTimes(1);
  });

  it('confirms an already-applied refund without writing', async () => {
    const { store, refunds, workflow } = build();
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    await workflow.approveRefund(callerOf(APPROVER), requested.id);
    const wrote = store.tx.ledger_adjustments.create.mock.calls.length;
    const confirmed = await workflow.processRefund(
      callerOf(APPROVER),
      requested.id,
    );
    expect(confirmed).toMatchObject({ status: 'applied' });
    expect(store.tx.ledger_adjustments.create).toHaveBeenCalledTimes(wrote);
    expect(store.tx.refunds.create).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
  });

  it('refuses a rejected refund', async () => {
    const { store, refunds, workflow } = build();
    seed(store);
    const requested = await refunds.createRefund(
      callerOf(PREPARER),
      body(),
      refundKey(1),
    );
    await workflow.rejectRefund(callerOf(APPROVER), requested.id);
    await expect(
      workflow.processRefund(callerOf(APPROVER), requested.id),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-029 the two disabled refund writers answer the registered 404', () => {
  afterEach(() => jest.restoreAllMocks());

  it('DELETE /finance/refunds/:id is disabled', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const handler = FinanceRefundsWorkflowController.prototype.deleteRefund;
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.DELETE,
    );
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('refunds/:id');
    expectDisabled(FinanceRefundsWorkflowController, handler);
  });

  it('POST /payments/stripe/refund is disabled', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const handler = PaymentsGatewayController.prototype.stripeRefund;
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('stripe/refund');
    expectDisabled(PaymentsGatewayController, handler);
  });

  it('the disabled handlers also refuse when called directly', () => {
    const workflow = new FinanceRefundsWorkflowController(
      {} as LegacyRefundDelegationService,
    );
    expect(() => workflow.deleteRefund()).toThrow(DomainException);
    const gateway = new PaymentsGatewayController({} as never, {} as never);
    expect(() => gateway.stripeRefund()).toThrow(DomainException);
  });
});
