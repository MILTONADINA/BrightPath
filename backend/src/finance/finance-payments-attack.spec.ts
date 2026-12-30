import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinancePaymentsController } from './finance-payments.controller';
import type { PaymentsService } from './payments.service';
import type { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import { MAX_UUID_LIST_ITEMS, uuidListArg } from './finance-route-args.helper';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { LegacyPaymentEditDisposition } from './payment-edit-disposition.helper';

/**
 * C03 attack tests (input F-06 / IFE-63, IFE-09). Each test performs the
 * hostile call and asserts the secure outcome.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '44444444-4444-4444-8444-444444444444';
const PAYMENT = '55555555-5555-4555-8555-555555555555';
const OTHER_INVOICE = '66666666-6666-4666-8666-666666666666';
const ACTOR = '88888888-8888-4888-8888-888888888888';

const uuids = (n: number): string[] =>
  Array.from(
    { length: n },
    (_, i) => `aaaaaaaa-aaaa-4aaa-8aaa-${i.toString(16).padStart(12, '0')}`,
  );

describe('IFE-63: by-invoices id list is bounded before any query', () => {
  const paymentService = { findByInvoiceIds: jest.fn() };
  const controller = new FinancePaymentsController(
    paymentService as Partial<PaymentsService> as PaymentsService,
    {} as LegacySettlementDelegationService,
  );
  const req = {
    user: { sub: ACTOR },
    authorizedRoles: ['finance'],
    organizationScope: { tenantWide: false, organizationIds: [OTHER_SCHOOL] },
  };

  afterEach(() => jest.clearAllMocks());

  it('IFE-63: the cap is the platform page maximum of 100', () => {
    expect(MAX_UUID_LIST_ITEMS).toBe(100);
  });

  it('IFE-63: 101 ids answer 400 before the payment read is reached', () => {
    const attempt = () =>
      controller.getPaymentsByInvoices(req, uuids(101).join(','));
    expect(attempt).toThrow(BadRequestException);
    expect(paymentService.findByInvoiceIds).not.toHaveBeenCalled();
  });

  it('IFE-63: a 5000-id list answers 400 from the parser itself', () => {
    expect(() => uuidListArg(uuids(5000).join(','))).toThrow(
      BadRequestException,
    );
  });

  it('IFE-63: duplicates cannot smuggle past the cap (counted before dedup)', () => {
    const [id] = uuids(1);
    expect(() =>
      uuidListArg(Array.from({ length: 101 }, () => id).join(',')),
    ).toThrow(BadRequestException);
  });

  it('IFE-63: exactly 100 ids still reach the scoped read', () => {
    const ids = uuids(100);
    controller.getPaymentsByInvoices(req, ids.join(','));
    expect(paymentService.findByInvoiceIds).toHaveBeenCalledWith(
      ACTOR,
      ids,
      ['finance'],
      req.organizationScope,
    );
  });
});

describe('IFE-09: PATCH /finance/payments/:id refuses authority and money fields', () => {
  const pipe = new BrightPathValidationPipe();
  const bodyMeta = {
    type: 'body' as const,
    metatype: UpdatePaymentDto,
    data: '',
  };

  async function rejectsBody(body: Record<string, unknown>): Promise<number> {
    try {
      await pipe.transform(body, bodyMeta);
    } catch (error) {
      if (error instanceof HttpException) return error.getStatus();
      throw error;
    }
    return HttpStatus.OK;
  }

  it.each([
    ['tenant_id', OTHER_TENANT],
    ['organization_id', OTHER_SCHOOL],
    ['student_id', OTHER_INVOICE],
    ['deleted_at', null],
    ['recorded_by', ACTOR],
  ])(
    'IFE-09: a body carrying %s is refused 400 by the whitelist',
    async (field, value) => {
      expect(await rejectsBody({ status: 'cancelled', [field]: value })).toBe(
        HttpStatus.BAD_REQUEST,
      );
    },
  );

  function untouchedClient() {
    const trap = () =>
      jest.fn(() => {
        throw new Error('database reached');
      });
    const model = () => ({
      findFirst: trap(),
      findMany: trap(),
      findUnique: trap(),
      update: trap(),
      updateMany: trap(),
    });
    return {
      payments: model(),
      invoices: model(),
      access_grants: model(),
      ledger_settlements: model(),
      ledger_corrections: model(),
      $transaction: trap(),
    };
  }

  it.each([
    [{ amount: '1.00' }],
    [{ invoice_id: OTHER_INVOICE }],
    [{ status: 'completed', invoice_id: OTHER_INVOICE }],
    [{ status: 'cancelled', amount: '99999.00' }],
    [{ notes: 'x' }],
  ])(
    'IFE-09: whitelisted money/identity edit %j is refused before any read and never re-credits',
    async (body) => {
      const dto = (await pipe.transform(body, bodyMeta)) as UpdatePaymentDto;
      const prisma = untouchedClient();
      const corrections = { prepare: jest.fn() };
      const disposition = new LegacyPaymentEditDisposition(
        prisma as Partial<PrismaService> as PrismaService,
        corrections as Partial<FinanceCorrectionsService> as FinanceCorrectionsService,
      );
      const outcome = disposition
        .dispose({ tenantId: TENANT, actorId: ACTOR }, PAYMENT, dto)
        .then(
          () => 'accepted',
          (error: unknown) =>
            error instanceof DomainException ? error.code : 'other',
        );
      await expect(outcome).resolves.toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      for (const m of Object.values(prisma)) {
        if (typeof m === 'function') expect(m).not.toHaveBeenCalled();
        else
          for (const fn of Object.values(m)) expect(fn).not.toHaveBeenCalled();
      }
      expect(corrections.prepare).not.toHaveBeenCalled();
    },
  );
});
