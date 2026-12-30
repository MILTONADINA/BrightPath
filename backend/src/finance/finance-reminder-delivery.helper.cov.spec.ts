import { NotFoundException } from '@nestjs/common';
import { sendResolvedInvoiceReminder } from './finance-reminder-delivery.helper';

const TENANT = 'tenant-claim';
const INVOICE = 'invoice-claim';
const lockedInvoice = {
  student_id: 'student-claim',
  status: 'pending',
  invoice_number: 'INV-9',
  total_amount: '2000.00',
  amount_paid: '500.00',
  currency: 'KES',
};

function claimPrisma(
  tenantRow: Record<string, unknown> = {
    tenants: 1n,
    poisoned_contacts: false,
  },
) {
  const prisma: Record<string, any> = {
    $queryRaw: jest.fn((query: { strings?: string[] }) => {
      const text = query.strings?.join(' ') ?? '';
      if (text.includes('locked_invoice AS MATERIALIZED'))
        return Promise.resolve([{ invoices: 1n }]);
      if (text.includes('poisoned_invoice_relation')) {
        return Promise.resolve([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]);
      }
      if (text.includes('WITH locked_tenant AS MATERIALIZED'))
        return Promise.resolve([tenantRow]);
      if (text.includes('FROM public.invoices'))
        return Promise.resolve([lockedInvoice]);
      return Promise.resolve([]);
    }),
    $executeRaw: jest.fn().mockResolvedValue(1),
    students: {
      findFirst: jest.fn().mockResolvedValue({
        first_name: 'Ada',
        last_name: 'Lovelace',
        profile_id: null,
        guardian_phone: '+254700000001',
        guardian_email: 'guardian@example.test',
      }),
    },
    student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findMany: jest.fn().mockResolvedValue([]) },
    tenants: { findFirst: jest.fn().mockResolvedValue({ country_code: 'KE' }) },
    fee_reminder_logs: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...data, status: 'queued' }),
        ),
      update: jest.fn().mockResolvedValue({}),
    },
    idempotency_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return prisma;
}
const okRelay = () => ({
  functions: {
    invoke: jest
      .fn()
      .mockResolvedValue({ data: { success: true }, error: null }),
  },
});
const send = (
  prisma: unknown,
  relay: unknown,
  key?: string,
  dto: Record<string, unknown> = { channel: 'sms' },
) =>
  sendResolvedInvoiceReminder(
    prisma as never,
    relay as never,
    TENANT,
    INVOICE,
    dto as never,
    key,
  );

describe('sendResolvedInvoiceReminder claim guards', () => {
  it('404s when the invoice tenant row cannot be locked, before any claim', async () => {
    const prisma = claimPrisma({ tenants: 0n, poisoned_contacts: false });
    const relay = okRelay();
    await expect(send(prisma, relay, 'idem-test-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(relay.functions.invoke).not.toHaveBeenCalled();
  });

  it('refuses a request-key binding written before effect fingerprints existed', async () => {
    const prisma = claimPrisma();
    prisma.idempotency_keys.findFirst.mockResolvedValue({
      response: { dispatchId: 'old' },
    });
    const relay = okRelay();
    await expect(send(prisma, relay, 'idem-test-2')).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
      }),
    });
    prisma.idempotency_keys.findFirst.mockResolvedValue({ response: null });
    await expect(send(prisma, relay, 'idem-test-2')).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
      }),
    });
    expect(relay.functions.invoke).not.toHaveBeenCalled();
  });

  it('reports an indeterminate outcome when a bound claim has no durable delivery row', async () => {
    const prisma = claimPrisma();
    const relay = okRelay();
    await send(prisma, relay, 'idem-test-3');
    const binding =
      prisma.idempotency_keys.create.mock.calls[0][0].data.response;
    prisma.idempotency_keys.findFirst.mockResolvedValue({ response: binding });
    prisma.fee_reminder_logs.findFirst.mockResolvedValue(null);
    relay.functions.invoke.mockClear();
    await expect(send(prisma, relay, 'idem-test-3')).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
      }),
    });
    expect(relay.functions.invoke).not.toHaveBeenCalled();
  });

  it('returns the exact stored delivery for an unbound key without sending again', async () => {
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'log-exact', status: 'failed' });
    const relay = okRelay();
    await expect(send(prisma, relay, 'idem-test-4')).resolves.toEqual({
      success: false,
      log_id: 'log-exact',
      status: 'failed',
    });
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(relay.functions.invoke).not.toHaveBeenCalled();
  });
});

describe('sendResolvedInvoiceReminder reporting failure', () => {
  it('keeps the queued claim and flags reporting_pending when the outcome row cannot be updated', async () => {
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.update.mockRejectedValue(new Error('db down'));
    const out = await send(prisma, okRelay(), 'idem-test-5');
    expect(out).toMatchObject({
      success: true,
      status: 'sent',
      reporting_pending: true,
    });
    expect(prisma.fee_reminder_logs.update).toHaveBeenCalledTimes(1);
  });
});
