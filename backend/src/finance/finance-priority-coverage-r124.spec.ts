import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { EncryptionService } from '../common/encryption.service';
import {
  findOrMigrateCanonicalGateway,
  patchCanonicalGateway,
} from './canonical-gateway-settings.helper';
import { FinancePlatformInvoicesController } from './finance-platform-invoices.controller';
import { mergeLegacyGatewayConfig } from './legacy-gateway-config.helper';
import {
  mobileMoneyReceiptId,
  persistCanonicalMobileMoneyReceipt,
  persistCleanupMobileMoneyReceipt,
} from './mobile-money-receipt.helper';
import {
  claimInvoiceCreditArbiter,
  closeProviderCancelledStripeAttempt,
  findRecentPendingPayment,
  releaseInvoiceCreditArbiter,
  reserveInvoicePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
  waitForWinningPendingPayment,
} from './pending-payment-idempotency.helper';
import { renderSubscriptionInvoiceEmail } from './subscription-invoice-email.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const INVOICE = '20000000-0000-4000-8000-000000000002';
const PAYMENT = '30000000-0000-4000-8000-000000000003';
const STUDENT = '40000000-0000-4000-8000-000000000004';

function encryption() {
  return {
    decrypt: jest.fn().mockReturnValue(
      JSON.stringify({
        publishable_key: 'pk_stored',
        secret_key: 'sk_stored',
      }),
    ),
    encrypt: jest.fn((value: string) => `encrypted:${value}`),
  } as unknown as jest.Mocked<EncryptionService>;
}

function receiptPayment(overrides: Record<string, unknown> = {}) {
  return {
    id: PAYMENT,
    tenant_id: TENANT,
    student_id: STUDENT,
    guardian_id: null,
    processed_by: null,
    payment_method: 'airtel',
    amount: new Prisma.Decimal('25.50'),
    currency: 'kes',
    ...overrides,
  };
}

function receiptTx() {
  return {
    profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    students: { findFirst: jest.fn().mockResolvedValue(null) },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    notifications: { create: jest.fn().mockResolvedValue({ id: 'notice' }) },
  };
}

const invoiceEmail = {
  invoice_number: 'SUB-R124',
  amount: '100.00',
  tax_amount: '0.00',
  total_amount: '100.00',
  currency: 'USD',
  billing_period_start: new Date('2026-08-01T00:00:00.000Z'),
  billing_period_end: new Date('2026-08-31T00:00:00.000Z'),
  due_date: new Date('2026-09-01T00:00:00.000Z'),
  status: 'pending',
  line_items: [{ description: 'Core plan', amount: '100.00' }],
};

describe('R124 finance priority uncovered contracts', () => {
  describe('platform invoice controller delegation', () => {
    const invoices = { listAllTenantInvoices: jest.fn() };
    const actions = {
      update: jest.fn(),
      resend: jest.fn(),
      pdfData: jest.fn(),
    };
    const controller = new FinancePlatformInvoicesController(
      invoices as never,
      actions as never,
    );

    beforeEach(() => jest.clearAllMocks());

    it('uses bounded list defaults and forwards explicit pagination', () => {
      controller.listAll({} as never);
      controller.listAll({ page: 3, limit: 20 } as never);
      expect(invoices.listAllTenantInvoices.mock.calls).toEqual([
        [1, 100],
        [3, 20],
      ]);
    });

    it('binds update, resend, and PDF actions to the authenticated subject', () => {
      const req = { user: { sub: 'platform-admin-r124' } } as never;
      const dto = { status: 'pending' } as never;
      controller.update(req, INVOICE, dto);
      controller.resend(
        req,
        INVOICE,
        `subscription-invoice:${INVOICE}:operation_r124`,
      );
      controller.pdf(req, INVOICE);

      expect(actions.update).toHaveBeenCalledWith(
        'platform-admin-r124',
        INVOICE,
        dto,
      );
      expect(actions.resend).toHaveBeenCalledWith(
        'platform-admin-r124',
        INVOICE,
      );
      expect(actions.pdfData).toHaveBeenCalledWith(
        'platform-admin-r124',
        INVOICE,
      );
    });

    it('fails resend before delegation when the operation key is absent', () => {
      expect(() =>
        controller.resend({ user: undefined } as never, INVOICE),
      ).toThrow(BadRequestException);
      expect(actions.resend).not.toHaveBeenCalled();
    });
  });

  describe('legacy gateway configuration CAS', () => {
    it('rejects an unknown tenant gateway', async () => {
      const prisma = {
        payment_gateways: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      await expect(
        mergeLegacyGatewayConfig({
          prisma: prisma as never,
          tenantId: TENANT,
          gatewayId: 'gateway-r124',
          incoming: {},
          decrypt: jest.fn(),
          encrypt: jest.fn(),
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('creates an omission-preserving encrypted payload from empty legacy config', async () => {
      const encrypt = jest.fn((value: string) => `enc:${value}`);
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const prisma = {
        payment_gateways: {
          findFirst: jest.fn().mockResolvedValue({
            config_encrypted: null,
            updated_at: null,
          }),
          updateMany,
        },
      };
      await mergeLegacyGatewayConfig({
        prisma: prisma as never,
        tenantId: TENANT,
        gatewayId: 'gateway-r124',
        incoming: { consumer_key: 'key-r124', consumer_secret: '' },
        decrypt: jest.fn(),
        encrypt,
      });
      expect(JSON.parse(encrypt.mock.calls[0][0])).toEqual({
        consumer_key: 'key-r124',
      });
      expect(updateMany.mock.calls[0][0].where).toEqual({
        id: 'gateway-r124',
        tenant_id: TENANT,
        updated_at: null,
      });
    });

    it('preserves stored secrets and reports a concurrent edit', async () => {
      const updatedAt = new Date('2026-08-25T12:00:00.000Z');
      const encrypt = jest.fn((value: string) => `enc:${value}`);
      const prisma = {
        payment_gateways: {
          findFirst: jest.fn().mockResolvedValue({
            config_encrypted: 'ciphertext-r124',
            updated_at: updatedAt,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      await expect(
        mergeLegacyGatewayConfig({
          prisma: prisma as never,
          tenantId: TENANT,
          gatewayId: 'gateway-r124',
          incoming: { publishable_key: 'pk_new', secret_key: '' },
          decrypt: jest
            .fn()
            .mockReturnValue(
              '{"publishable_key":"pk_old","secret_key":"sk_keep"}',
            ),
          encrypt,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(JSON.parse(encrypt.mock.calls[0][0])).toEqual({
        publishable_key: 'pk_new',
        secret_key: 'sk_keep',
      });
    });
  });

  describe('canonical gateway migration races', () => {
    it('decrypts a legacy row and reloads the canonical winner after P2002', async () => {
      const crypto = encryption();
      const winner = {
        id: 'canonical-r124',
        tenant_id: TENANT,
        gateway: 'stripe',
        settings: { _enc: 'winner' },
        is_active: true,
        test_mode: true,
      };
      const prisma = {
        payment_gateway_settings: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(winner),
          create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        },
        payment_gateways: {
          findFirst: jest.fn().mockResolvedValue({
            config_encrypted: 'legacy-ciphertext',
            is_active: true,
            environment: 'production',
          }),
        },
      };
      await expect(
        findOrMigrateCanonicalGateway(
          prisma as never,
          crypto,
          TENANT,
          'stripe',
        ),
      ).resolves.toBe(winner);
      expect(crypto.decrypt).toHaveBeenCalledWith('legacy-ciphertext');
      expect(prisma.payment_gateway_settings.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          gateway: 'stripe',
          is_active: true,
          test_mode: false,
        }),
      });
    });

    it('surfaces a concurrent first-save race as an explicit conflict', async () => {
      const crypto = encryption();
      const prisma = {
        payment_gateway_settings: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        },
        payment_gateways: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      await expect(
        patchCanonicalGateway({
          prisma: prisma as never,
          encryption: crypto,
          tenantId: TENANT,
          gateway: 'stripe',
          patch: { publishable_key: 'pk_r124', secret_key: 'sk_r124' },
        }),
      ).rejects.toThrow('Gateway settings changed while you were editing');
    });
  });

  describe('mobile-money receipt fallbacks', () => {
    it('queues an Airtel receipt to the explicitly linked guardian', async () => {
      const tx = receiptTx();
      tx.guardians.findFirst.mockResolvedValue({
        user_id: 'guardian-user-r124',
      });
      await persistCanonicalMobileMoneyReceipt(
        tx as never,
        new Logger(),
        receiptPayment({ guardian_id: 'guardian-r124' }) as never,
      );
      expect(tx.guardians.findFirst).toHaveBeenCalledWith({
        where: { id: 'guardian-r124', tenant_id: TENANT },
        select: { user_id: true },
      });
      expect(tx.notifications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: mobileMoneyReceiptId('airtel', PAYMENT),
          recipient_id: 'guardian-user-r124',
          body: 'Airtel Money payment of KES 25.50 received successfully.',
        }),
        select: { id: true },
      });
    });

    it('logs and returns for a cleanup row without exact currency or amount', async () => {
      const tx = receiptTx();
      const logger = { error: jest.fn() } as unknown as Logger;
      await persistCleanupMobileMoneyReceipt(
        tx as never,
        logger,
        receiptPayment({ currency: 'US' }) as never,
      );
      expect(logger.error).toHaveBeenCalledWith(
        `Payment ${PAYMENT} has no exact receipt currency/amount`,
      );
      expect(tx.notifications.create).not.toHaveBeenCalled();
    });

    it('distinguishes fail-closed and best-effort invalid decimal handling', async () => {
      const canonical = receiptTx();
      await expect(
        persistCanonicalMobileMoneyReceipt(
          canonical as never,
          new Logger(),
          receiptPayment({ amount: '0' }) as never,
        ),
      ).rejects.toMatchObject({ requirement: 'amount_or_currency' });

      const cleanup = receiptTx();
      const logger = { error: jest.fn() } as unknown as Logger;
      await persistCleanupMobileMoneyReceipt(
        cleanup as never,
        logger,
        receiptPayment({ amount: 'not-money' }) as never,
      );
      expect(logger.error).toHaveBeenCalled();
      expect(cleanup.notifications.create).not.toHaveBeenCalled();
    });

    it('logs a missing cleanup recipient after exhausting scoped fallbacks', async () => {
      const tx = receiptTx();
      const logger = { error: jest.fn() } as unknown as Logger;
      await persistCleanupMobileMoneyReceipt(
        tx as never,
        logger,
        receiptPayment() as never,
      );
      expect(logger.error).toHaveBeenCalledWith(
        `Payment ${PAYMENT} has no receipt recipient`,
      );
      expect(tx.notifications.create).not.toHaveBeenCalled();
    });
  });

  describe('pending payment arbitration defensive paths', () => {
    it('maps only a competing arbiter create to ConflictException', async () => {
      const duplicate = {
        $queryRaw: jest.fn().mockResolvedValue([{ locked: null }]),
        idempotency_keys: {
          create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        },
      };
      await expect(
        claimInvoiceCreditArbiter(
          duplicate as never,
          TENANT,
          INVOICE,
          'manual',
        ),
      ).rejects.toThrow('A live provider payment attempt exists');

      const storageError = new Error('idempotency storage offline');
      const broken = {
        $queryRaw: jest.fn().mockResolvedValue([{ locked: null }]),
        idempotency_keys: { create: jest.fn().mockRejectedValue(storageError) },
      };
      await expect(
        claimInvoiceCreditArbiter(broken as never, TENANT, INVOICE, 'manual'),
      ).rejects.toBe(storageError);
    });

    it('requires exact arbiter ownership on release', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ locked: null }]),
        idempotency_keys: {
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      await expect(
        releaseInvoiceCreditArbiter(
          tx as never,
          { key: 'key-r124', token: 'token-r124', tenantId: TENANT },
          'manual',
        ),
      ).rejects.toThrow('Invoice credit arbitration changed');
    });

    it('does not mask a non-unique failure while reserving provider contact', async () => {
      const storageError = new Error('reservation storage offline');
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ locked: null }]),
        idempotency_keys: {
          create: jest.fn().mockRejectedValue(storageError),
        },
      };
      const prisma = {
        $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      };
      await expect(
        reserveInvoicePaymentAttempt(prisma as never, {
          tenantId: TENANT,
          invoiceId: INVOICE,
          paymentMethod: 'stripe',
          amount: '10.00',
          nowMs: Date.parse('2026-08-25T12:00:00.000Z'),
        }),
      ).rejects.toBe(storageError);
    });

    it('rejects nonpositive and malformed replay amounts without reading payments', async () => {
      const prisma = { payments: { findFirst: jest.fn() } };
      const base = {
        tenantId: TENANT,
        invoiceId: INVOICE,
        paymentMethod: 'mpesa',
        nowMs: Date.parse('2026-08-25T12:00:00.000Z'),
      };
      await expect(
        findRecentPendingPayment(prisma as never, { ...base, amount: '0.00' }),
      ).resolves.toBeNull();
      await expect(
        findRecentPendingPayment(prisma as never, {
          ...base,
          amount: 'not-money',
        }),
      ).resolves.toBeNull();
      expect(prisma.payments.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when winner polling exhausts its bounded attempts', async () => {
      const prisma = {
        payments: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      await expect(
        waitForWinningPendingPayment(
          prisma as never,
          {
            tenantId: TENANT,
            invoiceId: INVOICE,
            paymentMethod: 'mpesa',
            amount: '10.00',
            nowMs: Date.parse('2026-08-25T12:00:00.000Z'),
          },
          { attempts: 1, delayMs: 0 },
        ),
      ).resolves.toBeNull();
    });

    it('rejects invalid Stripe replay amounts without reading payments', async () => {
      const prisma = { payments: { findMany: jest.fn() } };
      const base = {
        tenantId: TENANT,
        invoiceId: INVOICE,
        nowMs: Date.parse('2026-08-25T12:00:00.000Z'),
      };
      await expect(
        stripeDuplicatePendingPaymentRef(prisma as never, {
          ...base,
          amount: '-1.00',
        }),
      ).resolves.toBeNull();
      await expect(
        stripeDuplicatePendingPaymentRef(prisma as never, {
          ...base,
          amount: 'not-money',
        }),
      ).resolves.toBeNull();
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
    });

    it('does not release arbitration when the Stripe close CAS loses', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ payments: 1 }]),
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
        idempotency_keys: { deleteMany: jest.fn() },
      };
      const prisma = {
        $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      };
      await expect(
        closeProviderCancelledStripeAttempt(prisma as never, {
          tenantId: TENANT,
          invoiceId: INVOICE,
          paymentId: PAYMENT,
          paymentIntentId: 'pi_r124',
        }),
      ).rejects.toThrow('could not close the local attempt');
      expect(tx.idempotency_keys.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('subscription invoice email defensive rendering', () => {
    it('uses the platform currency and text fallbacks for absent stored labels', () => {
      const result = renderSubscriptionInvoiceEmail({
        ...invoiceEmail,
        currency: null,
        invoice_number: null as never,
        status: null,
      });
      expect(result.subject).toBe('Subscription Invoice Invoice');
      expect(result.text).toContain('Total: USD 100.00');
      expect(result.text).toContain('Status: pending');
    });

    it.each([
      [{ currency: 'US' }, 'currency'],
      [{ billing_period_start: new Date('invalid') }, 'period start'],
      [{ line_items: [null] }, 'line 1'],
      [{ line_items: [{ description: '', amount: '100.00' }] }, 'description'],
      [
        {
          billing_period_start: new Date('2026-09-01T00:00:00.000Z'),
          billing_period_end: new Date('2026-08-01T00:00:00.000Z'),
        },
        'billing period',
      ],
    ])('rejects malformed stored invoice facts: %p', (override, message) => {
      expect(() =>
        renderSubscriptionInvoiceEmail({
          ...invoiceEmail,
          ...override,
        } as never),
      ).toThrow(message as string);
      expect(() =>
        renderSubscriptionInvoiceEmail({
          ...invoiceEmail,
          ...override,
        } as never),
      ).toThrow(UnprocessableEntityException);
    });
  });
});
