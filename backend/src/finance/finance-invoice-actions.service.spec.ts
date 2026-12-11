import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { PrismaService } from '../prisma/prisma.service';
import { withApprovedReminderPolicy } from './fee-reminder-policy.spec-helper';
import { AuditService } from '../audit/audit.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import { Prisma } from '@prisma/client';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

// R122 / INV-MONEY: creditInvoice normalises the credited amount to an exact
// Prisma.Decimal (2dp) before it reaches `{ increment }` / `{ gte }`, so the
// ledger write never carries an IEEE-754 float. Assert the Decimal, not a
// number — a numeric expectation here would pass only while the float bug
// existed.
const money = (value: string) => new Prisma.Decimal(value);

const retainInvoiceLock = (
  tx: Parameters<typeof lockAndAssertInvoiceRelations>[0],
  args: Parameters<typeof lockAndAssertInvoiceRelations>[1],
): ReturnType<typeof lockAndAssertInvoiceRelations> =>
  Promise.resolve(
    Object.freeze({
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      tx,
      actorScope: args.actorScope,
    }) as Awaited<ReturnType<typeof lockAndAssertInvoiceRelations>>,
  );

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceInvoiceActionsService', () => {
  let service: FinanceInvoiceActionsService;
  // FR-013: reminder delivery mechanics are pinned under an approved policy;
  // the closed gate is asserted in the describe below.
  const reminderPolicy = withApprovedReminderPolicy();
  let audit: { log: jest.Mock };
  let relayInvoke: jest.Mock;
  let prisma: ReturnType<typeof ledgerHeadroomMocks> & {
    profiles: { findUnique: jest.Mock; findMany: jest.Mock };
    tenants: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
    student_guardians: { findMany: jest.Mock };
    invoices: {
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    fee_reminder_logs: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    idempotency_keys: { findFirst: jest.Mock; create: jest.Mock };
    payments: {
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    refunds: { findFirst: jest.Mock };
    payment_reversals: { findFirst: jest.Mock };
    audit_logs: { create: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    jest
      .mocked(lockAndAssertInvoiceRelations)
      .mockImplementation(retainInvoiceLock);
    prisma = {
      ...ledgerHeadroomMocks({}),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: T }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenants: {
        findFirst: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          first_name: 'Ada',
          last_name: 'Lovelace',
          profile_id: null,
          guardian_phone: '+254700000001',
          guardian_email: null,
        }),
      },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({
          id: 'inv-1',
          student_id: 's-1',
          invoice_number: 'INV-1',
          // Ledger fields: the reminder recomputes outstanding rather than
          // trusting the unmaintained `balance` column.
          students: { organization_id: 'school-1' },
          total_amount: '100.00',
          amount_paid: '0.00',
          currency: 'KES',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      fee_reminder_logs: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
        update: jest.fn().mockResolvedValue({ id: 'log-1' }),
      },
      idempotency_keys: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({
          invoice_id: 'inv-1',
          status: 'pending',
          amount: 100,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      refunds: { findFirst: jest.fn().mockResolvedValue(null) },
      // #436: the ledger-shape guard (assertNoLiveOrAppliedReversal) reads
      // payment_reversals on every credit-changing payment update.
      payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
      audit_logs: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query?.strings?.join(' ') ?? '';
        if (sql.includes('AS net_allocated')) return Promise.resolve([]);
        if (sql.includes('locked_tenant AS MATERIALIZED')) {
          return Promise.resolve([{ tenants: 1, poisoned_contacts: false }]);
        }
        if (sql.includes('FROM public.invoices')) {
          return Promise.resolve([
            {
              student_id: 's-1',
              status: 'pending',
              invoice_number: 'INV-1',
              total_amount: '100.00',
              amount_paid: '0.00',
              currency: 'KES',
            },
          ]);
        }
        return Promise.resolve([{ id: 'pay-1' }]);
      }),
      // Interactive transaction passes the same mock client through as tx.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    audit = { log: jest.fn() };
    relayInvoke = jest.fn().mockResolvedValue({
      data: { success: true, tag: 'provider-accepted' },
      error: null,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceInvoiceActionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        {
          provide: SupabaseService,
          useValue: {
            getClient: () => ({ functions: { invoke: relayInvoke } }),
          },
        },
        // FR-006: email reminders initiate only through the effect boundary;
        // a fail-closed stub keeps the non-email cases independent of it.
        {
          provide: ApiReplayEffectBoundaryService,
          useValue: {
            reserve: jest.fn().mockRejectedValue(new Error('no headroom')),
            initiate: jest.fn().mockRejectedValue(new Error('denied')),
          },
        },
      ],
    }).compile();
    service = module.get(FinanceInvoiceActionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('cancelInvoice scopes by tenant + soft-delete + cancellable/unpaid and 404s when absent', async () => {
    const res = await service.cancelInvoice(U, 'inv-1');
    expect(res).toEqual({ success: true, id: 'inv-1', status: 'cancelled' });
    // Guard: cancellable states only + no recorded payment (amount_paid = 0).
    expect(prisma.invoices.updateMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: 'inv-1',
        tenant_id: T,
        deleted_at: null,
        amount_paid: 0,
        status: { in: ['draft', 'pending', 'partial', 'overdue'] },
        paymentPlans: { none: { status: 'active', deleted_at: null } },
      }),
    );
    // count 0 + the disambiguating findFirst returning null ⇒ genuine 404.
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(service.cancelInvoice(U, 'inv-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  // MED: a fully/partially paid invoice must not be cancellable (would drive
  // balance negative / collection > 100%). count 0 but the row still exists ⇒
  // 409 Conflict, distinct from the 404 not-found above.
  it('cancelInvoice 409s when the invoice has recorded payments', async () => {
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.invoices.findFirst.mockResolvedValueOnce({ id: 'inv-1' });
    await expect(service.cancelInvoice(U, 'inv-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('cancelInvoice constrains a school-scoped actor to direct or student-derived invoice ownership', async () => {
    await service.cancelInvoice(U, 'inv-1', {
      tenantWide: false,
      organizationIds: ['school-1'],
    });

    expect(prisma.invoices.updateMany.mock.calls[0][0].where).toMatchObject({
      AND: expect.arrayContaining([
        {
          students: {
            is: { organization_id: { in: ['school-1'] } },
          },
        },
      ]),
    });
    expect(lockAndAssertInvoiceRelations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: T,
        invoiceId: 'inv-1',
        actorScope: {
          tenantWide: false,
          organizationIds: ['school-1'],
        },
      }),
    );
  });

  it('voidInvoice 409s when the invoice has recorded payments', async () => {
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.invoices.findFirst.mockResolvedValueOnce({ id: 'inv-1' });
    await expect(service.voidInvoice(U, 'inv-1', {})).rejects.toThrow(
      ConflictException,
    );
  });

  it('voidInvoice folds the reason into notes', async () => {
    await service.voidInvoice(U, 'inv-1', {
      metadata: { voided_reason: 'duplicate', voided_at: 'now' },
    });
    expect(prisma.invoices.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'cancelled',
      notes: 'Voided: duplicate',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: U,
        action: 'UPDATE',
        resource_type: 'Invoice',
        resource_id: 'inv-1',
        status: 'success',
        changes: {
          action: 'void-invoice',
          newStatus: 'cancelled',
          reason: 'duplicate',
        },
      }),
    });
  });

  it('voidInvoice exposes audit persistence failure instead of claiming success', async () => {
    prisma.audit_logs.create.mockRejectedValueOnce(
      new Error('audit persistence unavailable'),
    );

    await expect(service.voidInvoice(U, 'inv-1', {})).rejects.toThrow(
      'audit persistence unavailable',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.invoices.updateMany).toHaveBeenCalledTimes(1);
  });

  it('voidInvoice always writes status:cancelled and no notes without a reason', async () => {
    // No metadata => reason undefined => the `if (reason)` notes branch skipped.
    const res = await service.voidInvoice(U, 'inv-1', {});
    const data = prisma.invoices.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('cancelled');
    expect(data.notes).toBeUndefined();
    expect(res).toEqual({ success: true, id: 'inv-1', status: 'cancelled' });
  });

  it('voidInvoice can never forge a money-bearing status from client metadata', async () => {
    // Even if a tampered client smuggles a status hint through metadata, the
    // void verb hard-codes status:'cancelled' — never 'paid'/'partial'/'refunded'
    // — so an unpaid invoice can never be flipped to a falsely-paid state.
    await service.voidInvoice(U, 'inv-1', {
      metadata: { status: 'paid', voided_reason: 'x' } as Record<
        string,
        unknown
      >,
    });
    const data = prisma.invoices.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('cancelled');
    expect(data.status).not.toBe('paid');
  });

  it('voidInvoice ignores a non-string voided_reason (no notes written)', async () => {
    // metadata present but voided_reason is not a string => reason undefined.
    await service.voidInvoice(U, 'inv-1', {
      metadata: { voided_reason: 42 as unknown as string },
    });
    const data = prisma.invoices.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('cancelled');
    expect(data.notes).toBeUndefined();
  });

  it('voidInvoice 404s when no matching invoice is updated', async () => {
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(service.voidInvoice(U, 'inv-x', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('sendReminder resolves a guardian-only phone and records confirmed SMS delivery', async () => {
    const res = await service.sendReminder(U, 'inv-1', { channel: 'sms' });
    expect(res).toMatchObject({
      success: true,
      log_id: 'log-1',
      status: 'sent',
    });
    expect(prisma.fee_reminder_logs.create.mock.calls[0][0].data).toMatchObject(
      { tenant_id: T, invoice_id: 'inv-1', student_id: 's-1', channel: 'sms' },
    );
    expect(relayInvoke).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const advisoryLock = prisma.$executeRaw.mock.calls.find(([query]) =>
      query?.strings?.join('?').includes('pg_advisory_xact_lock'),
    );
    expect(advisoryLock).toBeDefined();
    expect(advisoryLock![0].values.join(':')).toContain(
      'fee-reminder-delivery',
    );
    expect(relayInvoke).toHaveBeenCalledWith(
      'send-sms',
      expect.objectContaining({
        body: {
          phone_number: '+254700000001',
          message:
            'Reminder: Invoice INV-1 for Ada Lovelace has an outstanding balance of KES 100.00.',
          tenant_id: T,
        },
      }),
    );
    (lockAndAssertInvoiceRelations as jest.Mock).mockRejectedValueOnce(
      new NotFoundException('Invoice not found'),
    );
    await expect(service.sendReminder(U, 'inv-x', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('replays one claimed provider delivery after its reporting-log update fails', async () => {
    let providerAccepts = 0;
    const acceptedKeys = new Set<string>();
    relayInvoke.mockImplementation(
      async (_name: string, options: { headers: Record<string, string> }) => {
        const key = options.headers['x-idempotency-key'];
        if (!acceptedKeys.has(key)) {
          acceptedKeys.add(key);
          providerAccepts += 1;
        }
        return {
          data: { success: true, provider_tag: `accepted-${key}` },
          error: null,
        };
      },
    );
    let durableLogId = '';
    prisma.fee_reminder_logs.create.mockImplementationOnce(
      async ({ data }: { data: { id: string } }) => {
        durableLogId = data.id;
        return { id: durableLogId, status: 'queued' };
      },
    );
    prisma.fee_reminder_logs.findFirst
      // First request: no legacy/exact/natural claim.
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prisma.fee_reminder_logs.update
      .mockRejectedValueOnce(new Error('reporting database unavailable'))
      .mockResolvedValueOnce({ id: 'durable-log-accepted', status: 'sent' });

    const first = await service.sendReminder(
      U,
      'inv-1',
      { channel: 'sms' },
      'outer-click-first',
    );
    const binding =
      prisma.idempotency_keys.create.mock.calls[0][0].data.response;
    prisma.idempotency_keys.findFirst.mockResolvedValueOnce({
      response: binding,
    });
    prisma.fee_reminder_logs.findFirst.mockResolvedValueOnce({
      id: durableLogId,
      status: 'queued',
    });
    const retry = await service.sendReminder(
      U,
      'inv-1',
      { channel: 'sms' },
      'outer-click-first',
    );

    const providerKeys = relayInvoke.mock.calls.map(
      (call) => call[1].headers['x-idempotency-key'] as string,
    );
    expect(first).toEqual({
      success: true,
      log_id: durableLogId,
      status: 'sent',
      reporting_pending: true,
    });
    expect(retry).toEqual({
      success: true,
      log_id: durableLogId,
      status: 'queued',
    });
    expect(providerKeys).toHaveLength(1);
    expect(acceptedKeys.size).toBe(1);
    expect(providerAccepts).toBe(1);
    expect(prisma.fee_reminder_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.fee_reminder_logs.update).toHaveBeenCalledTimes(1);
    expect(relayInvoke.mock.calls[0][1].body).toEqual({
      phone_number: '+254700000001',
      message:
        'Reminder: Invoice INV-1 for Ada Lovelace has an outstanding balance of KES 100.00.',
      tenant_id: T,
    });
  });

  it('gives two deliberate completed reminders distinct dispatch identities', async () => {
    let created = 0;
    prisma.fee_reminder_logs.create.mockImplementation(
      async (args: { data: { id?: string } }) => ({
        id: args.data.id ?? `fallback-log-${++created}`,
        status: 'queued',
      }),
    );
    prisma.fee_reminder_logs.findFirst.mockResolvedValue(null);

    const first = await service.sendReminder(
      U,
      'inv-1',
      { channel: 'sms' },
      'deliberate-reminder-a',
    );
    const second = await service.sendReminder(
      U,
      'inv-1',
      { channel: 'sms' },
      'deliberate-reminder-b',
    );

    const providerKeys = relayInvoke.mock.calls.map(
      (call) => call[1].headers['x-idempotency-key'] as string,
    );
    expect(first.status).toBe('sent');
    expect(second.status).toBe('sent');
    expect(first.log_id).not.toBe(second.log_id);
    expect(providerKeys).toHaveLength(2);
    expect(new Set(providerKeys).size).toBe(2);
    expect(prisma.fee_reminder_logs.create).toHaveBeenCalledTimes(2);
    expect(prisma.fee_reminder_logs.update).toHaveBeenCalledTimes(2);
  });

  it('preserves the direct student phone as the sole SMS recipient', async () => {
    prisma.students.findFirst.mockResolvedValueOnce({
      first_name: 'Direct',
      last_name: 'Student',
      profile_id: 'profile-student',
      guardian_phone: '+254700000099',
      guardian_email: 'fallback@example.test',
    });
    prisma.student_guardians.findMany.mockResolvedValueOnce([
      {
        guardians: {
          user_id: 'profile-guardian',
          phone_primary: '+254700000098',
          email: 'linked@example.test',
          sms_opt_in: true,
          email_opt_in: true,
        },
      },
    ]);
    prisma.profiles.findMany.mockResolvedValueOnce([
      {
        id: 'profile-student',
        phone: '+254700000001',
        email: 'student@example.test',
      },
      {
        id: 'profile-guardian',
        phone: '+254700000097',
        email: 'profile-guardian@example.test',
      },
    ]);

    const res = await service.sendReminder(U, 'inv-1', { channel: 'sms' });

    expect(res).toMatchObject({ success: true, status: 'sent' });
    expect(relayInvoke).toHaveBeenCalledTimes(1);
    expect(relayInvoke).toHaveBeenCalledWith(
      'send-sms',
      expect.objectContaining({
        body: expect.objectContaining({
          phone_number: '+254700000001',
          tenant_id: T,
        }),
      }),
    );
  });

  it('delivers WhatsApp to a linked guardian profile when no direct contact exists', async () => {
    prisma.students.findFirst.mockResolvedValueOnce({
      first_name: 'Linked',
      last_name: 'Guardian',
      profile_id: null,
      guardian_phone: null,
      guardian_email: null,
    });
    prisma.student_guardians.findMany.mockResolvedValueOnce([
      {
        guardians: {
          user_id: 'profile-linked-guardian',
          phone_primary: ' ',
          email: null,
          sms_opt_in: true,
          email_opt_in: true,
        },
      },
    ]);
    prisma.profiles.findMany.mockResolvedValueOnce([
      {
        id: 'profile-linked-guardian',
        phone: '+254733333333',
        email: 'linked-profile@example.test',
      },
    ]);

    const res = await service.sendReminder(U, 'inv-1', {
      channel: 'whatsapp',
    });

    expect(res).toMatchObject({ success: true, status: 'sent' });
    expect(relayInvoke).toHaveBeenCalledTimes(1);
    expect(relayInvoke).toHaveBeenCalledWith(
      'send-whatsapp',
      expect.objectContaining({
        body: {
          to: ['+254733333333'],
          message:
            'Reminder: Invoice INV-1 for Linked Guardian has an outstanding balance of KES 100.00.',
          tenant_id: T,
        },
      }),
    );
  });

  it('sendReminder defaults the channel to email when none is supplied', async () => {
    // dto.channel undefined => `?? 'email'`.
    await service.sendReminder(U, 'inv-1', {});
    expect(prisma.fee_reminder_logs.create.mock.calls[0][0].data).toMatchObject(
      { channel: 'email' },
    );
  });

  // --- R16-06 regression: NO fabricated delivery ---

  it('R16-06: records the reminder as queued FIRST (never pre-stamps sent)', async () => {
    await service.sendReminder(U, 'inv-1', { channel: 'sms' });
    // Phase 1 write must be 'queued', with no sent_at — the old code wrote
    // status:'sent' + sent_at:new Date() unconditionally before any send.
    expect(prisma.fee_reminder_logs.create.mock.calls[0][0].data).toMatchObject(
      {
        status: 'queued',
        sent_at: null,
      },
    );
    expect(
      prisma.fee_reminder_logs.create.mock.calls[0][0].data.status,
    ).not.toBe('sent');
  });

  it('R16-06: an email reminder with NO recipients fails (no fabricated sent) — log flipped to failed, success:false', async () => {
    // No emails on the dto and no SMTP provider configured → the email channel
    // cannot deliver, so the endpoint must surface the failure rather than
    // returning a fabricated success.
    const prev = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    const res = await service.sendReminder(U, 'inv-1', { channel: 'email' });
    expect(res.success).toBe(false);
    expect(res.status).toBe('failed');
    expect(res.message).toContain('recipient');
    expect(relayInvoke).not.toHaveBeenCalled();
    // The log row was flipped to the real outcome (failed), with no sent_at.
    expect(prisma.fee_reminder_logs.update).toHaveBeenCalledWith({
      where: { id: 'log-1', tenant_id: T },
      data: expect.objectContaining({
        status: 'failed',
        sent_at: null,
        updated_at: expect.any(Date),
      }),
    });
    if (prev !== undefined) process.env.SMTP_HOST = prev;
  });

  it('does not let a client-supplied email fabricate a server-resolved recipient', async () => {
    const res = await service.sendReminder(U, 'inv-1', {
      channel: 'email',
      emails: ['fabricated-recipient@example.test'],
    });

    expect(res).toMatchObject({
      success: false,
      status: 'failed',
      message: expect.stringContaining('recipient'),
    });
    expect(prisma.fee_reminder_logs.update.mock.calls[0][0].data).toMatchObject(
      { status: 'failed', sent_at: null },
    );
    expect(relayInvoke).not.toHaveBeenCalled();
  });

  it('R16-06: an email reminder that has recipients but no provider also fails (stats never counts it as sent)', async () => {
    const prev = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    prisma.students.findFirst.mockResolvedValueOnce({
      first_name: 'Ada',
      last_name: 'Lovelace',
      profile_id: null,
      guardian_phone: null,
      guardian_email: 'parent@example.com',
    });
    const res = await service.sendReminder(U, 'inv-1', {
      channel: 'email',
      subject: 'Reminder',
      message: 'Pay up',
    });
    expect(res.success).toBe(false);
    expect(res.status).toBe('failed');
    // FR-006 (feature 56): email initiates only through the effect boundary;
    // with no admitted school-bound effect there is no provider send at all.
    expect(res.message).toBe('Email delivery is not available');
    // Critically: the flip is to 'failed', never 'sent' — so
    // FinanceFeeRemindersService.stats (which counts 'sent') is not inflated.
    expect(prisma.fee_reminder_logs.update.mock.calls[0][0].data.status).toBe(
      'failed',
    );
    if (prev !== undefined) process.env.SMTP_HOST = prev;
  });

  it('verifyReceipt updates the payment, tenant + soft-delete scoped', async () => {
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'verified',
      notes: 'ok',
    });
    expect(res).toEqual({ success: true, id: 'pay-1', status: 'verified' });
    // read is tenant + soft-delete scoped
    expect(prisma.payments.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: 'pay-1',
        tenant_id: T,
        deleted_at: null,
      }),
    );
    // The canonical correction path locks and re-reads the same live tenant row
    // before updating it, so concurrent status/ledger writers serialize.
    expect(lockAndAssertPaymentRelations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ tenantId: T, paymentId: 'pay-1' }),
    );
    expect(prisma.payments.findFirst.mock.calls[1][0].where).toEqual(
      expect.objectContaining({
        id: 'pay-1',
        tenant_id: T,
        deleted_at: null,
      }),
    );
    expect(prisma.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: T },
      data: expect.objectContaining({ status: 'verified', notes: 'ok' }),
    });
    // a non-money status (verified) must NOT credit the invoice
    expect(prisma.invoices.update).not.toHaveBeenCalled();
  });

  it('verifyReceipt constrains its authoritative read to the actor organization scope', async () => {
    await service.verifyReceipt(
      U,
      'pay-1',
      { status: 'verified' },
      { tenantWide: false, organizationIds: ['school-1'] },
    );

    expect(prisma.payments.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'pay-1',
      tenant_id: T,
      AND: expect.arrayContaining([
        {
          students: {
            is: { organization_id: { in: ['school-1'] } },
          },
        },
      ]),
    });
  });

  it('verifyReceipt 404s when the receipt is out of tenant / deleted', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.verifyReceipt(U, 'pay-x', { status: 'verified' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.payments.update).not.toHaveBeenCalled();
  });

  it('R4-18: marking a receipt completed credits the linked invoice exactly once', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'pending',
      amount: 250,
    });
    // R14-03: the →completed transition is a status-guarded compare-and-set
    // claim (updateMany), still tenant + soft-delete scoped. The winning claim
    // (count > 0) is what authorises the credit.
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 1 });
    // creditInvoice re-reads the POST-increment total to derive status (R10-09
    // sibling): 0 + 250 = 250 of 250 → paid.
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 250,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'completed',
    });
    expect(res.status).toBe('completed');
    // The claim pins the exact eligible source state, so terminal/refunded
    // receipts cannot be swept back into completed.
    const claim = prisma.payments.updateMany.mock.calls[0][0];
    expect(claim.where).toMatchObject({
      id: 'pay-1',
      tenant_id: T,
      deleted_at: null,
      status: 'pending',
    });
    // Relation-side ownership predicates are part of the claim too; an
    // unscoped payment graph must never be eligible for a money-moving write.
    expect(claim.where.AND).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tenant_id: T }),
        expect.objectContaining({ students: expect.anything() }),
      ]),
    );
    expect(claim.data).toEqual(
      expect.objectContaining({
        status: 'completed',
        updated_at: expect.any(Date),
      }),
    );
    // creditInvoice ran: atomic increment, THEN status recomputed from the
    // post-increment re-read (never a stale read alongside the increment).
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'inv-1',
        tenant_id: T,
        deleted_at: null,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: money('250') } },
    });
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', tenant_id: T, deleted_at: null },
      data: expect.objectContaining({ status: 'paid' }),
    });
  });

  it('R14-03: a concurrent second verify-completed is a no-op claim and does NOT double-credit', async () => {
    // Both requests read the same pending receipt (the stale-read window). The
    // FIRST verify wins the compare-and-set claim; the SECOND loses it
    // (updateMany matches 0 rows because the status is already 'completed') and
    // must therefore credit nothing — exactly-once crediting under concurrency.
    const pendingReceipt = {
      invoice_id: 'inv-1',
      status: 'pending',
      amount: 250,
    };
    prisma.payments.findFirst
      .mockResolvedValueOnce(pendingReceipt)
      .mockResolvedValueOnce(pendingReceipt)
      .mockResolvedValueOnce({ status: 'completed' });
    prisma.invoices.findFirst.mockResolvedValue({
      amount_paid: 250,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });
    // 1st claim wins (count 1), 2nd claim loses (count 0).
    prisma.payments.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const first = await service.verifyReceipt(U, 'pay-1', {
      status: 'completed',
    });
    const second = await service.verifyReceipt(U, 'pay-1', {
      status: 'completed',
    });

    // Both calls report success/completed to the caller (idempotent verb)...
    expect(first).toEqual({ success: true, id: 'pay-1', status: 'completed' });
    expect(second).toEqual({ success: true, id: 'pay-1', status: 'completed' });
    // ...but the invoice was credited EXACTLY ONCE: only the winning claim ran
    // creditInvoice, so a single increment landed (not two).
    const increments = prisma.invoices.updateMany.mock.calls.filter(
      (c) => c[0]?.data?.amount_paid?.increment !== undefined,
    );
    expect(increments).toHaveLength(1);
    expect(increments[0][0]).toEqual({
      where: {
        id: 'inv-1',
        tenant_id: T,
        deleted_at: null,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: money('250') } },
    });
  });

  it('R4-18: re-verifying an already-completed receipt does not double-credit', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    // The compare-and-set claim matches 0 rows (already completed) → no credit.
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'completed',
    });
    expect(res).toEqual({ success: true, id: 'pay-1', status: 'completed' });
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('never completes or re-credits a refunded receipt', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'refunded',
      amount: 250,
    });

    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'completed' }),
    ).rejects.toThrow('refunded');
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('does not report completion when a concurrent refund wins the exact-state claim', async () => {
    prisma.payments.findFirst
      .mockResolvedValueOnce({
        invoice_id: 'inv-1',
        status: 'pending',
        amount: 250,
      })
      .mockResolvedValueOnce({ status: 'refunded' });
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'completed' }),
    ).rejects.toThrow('changed to refunded');
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('allows a verified intake receipt to complete and credit once', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'verified',
      amount: 250,
    });
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 1 });
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 250,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });

    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'completed' }),
    ).resolves.toMatchObject({ status: 'completed' });
    expect(prisma.payments.updateMany.mock.calls[0][0].where.status).toBe(
      'verified',
    );
  });

  it('R4-18: completing a receipt with no linked invoice credits nothing', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: null,
      status: 'pending',
      amount: 250,
    });
    // Claim wins, but there is no invoice to credit.
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 1 });
    await service.verifyReceipt(U, 'pay-1', { status: 'completed' });
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  // --- R62: completed→non-money downgrade must REVERSE the prior credit ---

  it('R62: re-verifying a completed (credited) receipt to rejected reverses the credit exactly once', async () => {
    // The receipt was already 'completed' — it had incremented amount_paid.
    // A chargeback/fraud re-verify to 'rejected' must DECREMENT the invoice,
    // not leave it over-credited and falsely paid.
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    // creditInvoice re-reads the post-decrement total: 250 - 250 = 0 of 250.
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 0,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'rejected',
      notes: 'chargeback',
    });
    expect(res).toEqual({ success: true, id: 'pay-1', status: 'rejected' });
    // The locked re-read verifies that the receipt is STILL at the expected
    // money status before the canonical ledger correction writes it.
    expect(prisma.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: T },
      data: expect.objectContaining({
        status: 'rejected',
        notes: 'chargeback',
      }),
    });
    // creditInvoice ran with a NEGATIVE amount: amount_paid decremented by 250,
    // guarded (R73) so the decrement can't drive amount_paid below zero.
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'inv-1',
        tenant_id: T,
        deleted_at: null,
        amount_paid: { gte: money('250') },
      },
      data: { amount_paid: { increment: money('-250') } },
    });
    // ...and the invoice status was recomputed from the post-decrement total.
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', tenant_id: T, deleted_at: null },
      data: expect.objectContaining({ status: expect.any(String) }),
    });
  });

  it('R62: a paid receipt flipped to failed also reverses (paid is money-received too)', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'paid',
      amount: 80,
    });
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 20,
      students: { organization_id: 'school-1' },
      total_amount: 100,
    });
    await service.verifyReceipt(U, 'pay-1', { status: 'failed' });
    expect(prisma.payments.update.mock.calls[0][0].data.status).toBe('failed');
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'inv-1',
        tenant_id: T,
        deleted_at: null,
        amount_paid: { gte: money('80') },
      },
      data: { amount_paid: { increment: money('-80') } },
    });
  });

  it('R62: a LOST downgrade claim (count 0) reverses nothing — exactly-once under concurrency', async () => {
    // Two concurrent downgrades: the loser matches 0 rows (status already moved
    // off its money-received value) and must NOT double-reverse the credit.
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    // The loser now learns the state moved instead of reporting a success it
    // did not perform — silently returning ok let a caller believe the
    // downgrade applied when another writer had already changed the row.
    prisma.payments.findFirst.mockResolvedValueOnce({ status: 'pending' });
    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'rejected' }),
    ).rejects.toThrow(/Receipt changed to pending/);
    // No decrement happened because the claim was lost.
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('R62: downgrading a completed receipt with NO linked invoice reverses nothing', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: null,
      status: 'completed',
      amount: 250,
    });
    const res = await service.verifyReceipt(U, 'pay-1', { status: 'rejected' });
    expect(res.status).toBe('rejected');
    // No invoice to back the credit out of → no reversal, but the locked status
    // transition still persists.
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: T },
      data: expect.objectContaining({ status: 'rejected' }),
    });
  });

  it('R62: a non-money receipt (never credited) flipped to another non-money status reverses nothing', async () => {
    // status 'verified' never credited, so flipping it to 'rejected' must NOT
    // touch the invoice. The write still goes through a row lock + expected
    // prior-state check, so two concurrent verifiers cannot use a stale state.
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'verified',
      amount: 250,
    });
    const res = await service.verifyReceipt(U, 'pay-1', { status: 'rejected' });
    expect(res.status).toBe('rejected');
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: T },
      data: expect.objectContaining({ status: 'rejected' }),
    });
  });

  // --- audit trail: BOTH money-moving receipt transitions are logged ---

  it('verifyReceipt audits the money-received completion (claimed.count > 0)', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'pending',
      amount: 250,
    });
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 1 });
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 250,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });
    await service.verifyReceipt(U, 'pay-1', { status: 'completed' });
    // Mirrors PaymentsWriteService.reconcile's audit shape exactly.
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: U,
        action: 'UPDATE',
        resource_type: 'Payment',
        resource_id: 'pay-1',
        status: 'success',
        changes: {
          action: 'verify-receipt',
          newStatus: 'completed',
          // completion credits (does not reverse) the invoice.
          creditReversed: false,
        },
      }),
    });
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('verifyReceipt does NOT audit a completion whose claim lost (count 0, idempotent re-verify)', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    // The compare-and-set claim matches 0 rows (already completed) → no credit,
    // and — like reconcile — no fresh audit row for a no-op transition.
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });
    await service.verifyReceipt(U, 'pay-1', { status: 'completed' });
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('verifyReceipt audits the chargeback/fraud downgrade (credit reversal) branch', async () => {
    // A money-received receipt flipped to rejected reverses the prior credit —
    // the sensitive transition that previously left NO audit trail.
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 0,
      students: { organization_id: 'school-1' },
      total_amount: 250,
    });
    await service.verifyReceipt(U, 'pay-1', {
      status: 'rejected',
      notes: 'chargeback',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: U,
        action: 'UPDATE',
        resource_type: 'Payment',
        resource_id: 'pay-1',
        status: 'success',
        changes: {
          action: 'verify-receipt',
          newStatus: 'rejected',
          // completed → non-money backs out the prior invoice credit.
          creditReversed: true,
        },
      }),
    });
  });

  it('verifyReceipt marks creditReversed:false for a non-money verify that never credited', async () => {
    // A 'verified' receipt never credited, so flipping it to 'rejected' still
    // audits (sensitive) but is not a reversal.
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'verified',
      amount: 250,
    });
    await service.verifyReceipt(U, 'pay-1', { status: 'rejected' });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'UPDATE',
        resource_type: 'Payment',
        resource_id: 'pay-1',
        changes: expect.objectContaining({
          newStatus: 'rejected',
          creditReversed: false,
        }),
      }),
    });
  });

  it('verifyReceipt fails the money transaction when its audit row cannot be written', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      invoice_id: 'inv-1',
      status: 'verified',
      amount: 250,
    });
    prisma.audit_logs.create.mockRejectedValueOnce(
      new Error('audit persistence unavailable'),
    );

    // The audit row is written on the transaction client, so its failure
    // propagates out of the callback and rolls the receipt change back.
    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'rejected' }),
    ).rejects.toThrow('audit persistence unavailable');
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('every action forbids a user without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.cancelInvoice(U, 'inv-1')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.voidInvoice(U, 'inv-1', {})).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.sendReminder(U, 'inv-1', {})).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'verified' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-013: without an approved reminder policy sendReminder refuses before any read or delivery', async () => {
    reminderPolicy.withdraw();
    await expect(
      service.sendReminder(U, 'inv-1', { channel: 'sms' }),
    ).rejects.toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
      status: 404,
    });
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(relayInvoke).not.toHaveBeenCalled();
  });
});
