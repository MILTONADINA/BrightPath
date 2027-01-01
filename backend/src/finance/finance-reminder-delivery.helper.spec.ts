import { NotFoundException } from '@nestjs/common';
import { effectHarness } from '../common/api-replay/api-replay-effect.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  deliverInvoiceReminder,
  resolveInvoiceReminderContacts,
  sendResolvedInvoiceReminder,
} from './finance-reminder-delivery.helper';

const T = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const DISPATCH = '33333333-3333-4333-8333-333333333333';

/** BPB-API-REPLAY effect-boundary double: reserve + initiate only. */
function emailEffectDouble(
  initiate: jest.Mock = jest.fn(async () => ({
    state: 'INDETERMINATE',
    reference: 'sandbox-email-ref',
  })),
) {
  const boundary = {
    reserve: jest.fn(async () => 'effect-1'),
    initiate,
  };
  const store = {
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn({})),
    api_replay_external_effects: { findFirst: jest.fn(async () => null) },
  };
  return {
    boundary,
    store,
    emailEffect: {
      boundary,
      store,
      context: {
        scope: { tenantId: T, organizationId: O, actorId: ACTOR },
        intentId: DISPATCH,
      },
    } as never,
  };
}

describe('deliverInvoiceReminder (R16-06)', () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  it('returns "queued" for sms/whatsapp/in_app (backend is NOT their provider) and never sends mail', async () => {
    for (const channel of ['sms', 'whatsapp', 'in_app']) {
      const out = await deliverInvoiceReminder({ channel });
      expect(out).toEqual({ status: 'queued' });
    }
  });

  it('binds SMS idempotency identities to recipients, not query order', async () => {
    const invoke = jest.fn().mockResolvedValue({
      data: { success: true },
      error: null,
    });
    const base = {
      channel: 'sms',
      tenantId: 'tenant-order-proof',
      invoiceId: 'invoice-order-proof',
      dispatchId: 'dispatch-order-proof',
      relay: { functions: { invoke } } as never,
    };

    expect(
      await deliverInvoiceReminder({
        ...base,
        phones: ['+254700000001', '+254700000002'],
      }),
    ).toEqual({ status: 'sent' });
    expect(
      await deliverInvoiceReminder({
        ...base,
        phones: ['+254700000002', '+254700000001'],
      }),
    ).toEqual({ status: 'sent' });

    const calls = invoke.mock.calls.map(([, options]) => ({
      phone: options.body.phone_number as string,
      key: options.headers['x-idempotency-key'] as string,
    }));
    expect(calls).toHaveLength(4);
    const keysByPhone = new Map<string, string[]>();
    for (const call of calls) {
      keysByPhone.set(call.phone, [
        ...(keysByPhone.get(call.phone) ?? []),
        call.key,
      ]);
    }
    expect([...keysByPhone.keys()].sort()).toEqual([
      '+254700000001',
      '+254700000002',
    ]);
    expect(keysByPhone.get('+254700000001')).toHaveLength(2);
    expect(keysByPhone.get('+254700000002')).toHaveLength(2);
    expect(new Set(keysByPhone.get('+254700000001')).size).toBe(1);
    expect(new Set(keysByPhone.get('+254700000002')).size).toBe(1);
    expect(keysByPhone.get('+254700000001')![0]).not.toBe(
      keysByPhone.get('+254700000002')![0],
    );
  });

  it('email with no recipients => failed (no fabricated sent)', async () => {
    const d = emailEffectDouble();
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: [],
      emailEffect: d.emailEffect,
    });
    expect(out.status).toBe('failed');
    expect(out.message).toContain('recipient');
    expect(d.boundary.reserve).not.toHaveBeenCalled();
  });

  it('FR-006: email without an effect-boundary context => failed, nothing initiated', async () => {
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out).toEqual({
      status: 'failed',
      message: 'Email delivery is not available',
    });
  });

  it('FR-006: reserves the effect before initiating it through the boundary', async () => {
    process.env.MAIL_FROM = 'fees@brightpath.africa';
    const d = emailEffectDouble();
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['parent@example.com'],
      subject: 'Reminder: INV-1',
      message: 'You owe 100',
      emailEffect: d.emailEffect,
    });
    expect(out).toEqual({ status: 'sent' });
    expect(d.boundary.reserve).toHaveBeenCalledWith(
      {},
      { tenantId: T, organizationId: O, actorId: ACTOR },
      {
        intentId: DISPATCH,
        catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND',
        provider: 'sandbox-email',
      },
    );
    expect(d.boundary.initiate).toHaveBeenCalledWith(
      { tenantId: T, organizationId: O, actorId: ACTOR },
      'effect-1',
      expect.objectContaining({
        from: 'fees@brightpath.africa',
        to: ['parent@example.com'],
        subject: 'Reminder: INV-1',
        text: 'You owe 100',
      }),
    );
    expect(d.boundary.reserve.mock.invocationCallOrder[0]).toBeLessThan(
      d.boundary.initiate.mock.invocationCallOrder[0],
    );
  });

  it('FR-007: a boundary denial (revoked actor / disabled profile) => failed, nothing sent', async () => {
    const d = emailEffectDouble(
      jest.fn(async () => {
        throw new DomainException(ErrorCode.IDEMPOTENCY_EFFECT_DENIED, 'no');
      }),
    );
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
      emailEffect: d.emailEffect,
    });
    expect(out).toEqual({
      status: 'failed',
      message: 'Email delivery is not authorized for this school',
    });
  });

  it('FR-006: an unknown provider outcome stays queued for reconciliation, never "sent" or "failed"', async () => {
    const d = emailEffectDouble(
      jest.fn(async () => ({ state: 'INDETERMINATE' })),
    );
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
      emailEffect: d.emailEffect,
    });
    expect(out).toEqual({
      status: 'queued',
      message: 'Delivery outcome is pending reconciliation',
    });
  });

  it('email uses safe from/subject/message defaults when omitted', async () => {
    delete process.env.MAIL_FROM;
    delete process.env.EMAIL_FROM;
    const d = emailEffectDouble();
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
      emailEffect: d.emailEffect,
    });
    expect(out).toEqual({ status: 'sent' });
    const arg = d.boundary.initiate.mock.calls[0][2];
    expect(arg.from).toBe('no-reply@brightpath.africa');
    expect(typeof arg.subject).toBe('string');
    expect(typeof arg.text).toBe('string');
  });
});

describe('resolveInvoiceReminderContacts', () => {
  const tenantId = 'tenant-tagged';
  const studentId = 'student-tagged';

  function contactPrisma(
    student: Record<string, unknown>,
    links: Array<Record<string, unknown>> = [],
    profiles: Array<Record<string, unknown>> = [],
    countryCode = 'KE',
  ) {
    return {
      $queryRaw: jest.fn().mockResolvedValue([]),
      students: { findFirst: jest.fn().mockResolvedValue(student) },
      student_guardians: { findMany: jest.fn().mockResolvedValue(links) },
      profiles: { findMany: jest.fn().mockResolvedValue(profiles) },
      tenants: {
        findFirst: jest.fn().mockResolvedValue({ country_code: countryCode }),
      },
    };
  }

  it('preserves direct student contacts without fanning out to guardian fallbacks', async () => {
    const prisma = contactPrisma(
      {
        first_name: 'Direct',
        last_name: 'Student',
        profile_id: 'profile-student',
        guardian_phone: '+254700000099',
        guardian_email: 'fallback@example.test',
      },
      [
        {
          guardians: {
            user_id: 'profile-guardian',
            phone_primary: '+254700000098',
            email: 'linked@example.test',
            sms_opt_in: true,
            email_opt_in: true,
          },
        },
      ],
      [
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
      ],
    );

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result).toEqual({
      studentName: 'Direct Student',
      contacts: {
        phones: ['+254700000001'],
        emails: ['student@example.test'],
      },
    });
    expect(result.contacts.phones).toHaveLength(1);
    expect(result.contacts.emails).toHaveLength(1);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      }),
    );
    expect(prisma.student_guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          student_id: studentId,
          tenant_id: tenantId,
          guardians: { is: { tenant_id: tenantId } },
        },
        take: 25,
      }),
    );
    expect(prisma.profiles.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['profile-student', 'profile-guardian'] },
        tenant_id: tenantId,
      },
      select: { id: true, phone: true, email: true },
      take: 2,
    });
  });

  it('uses denormalized guardian contacts when the student has no direct profile contact', async () => {
    const prisma = contactPrisma({
      first_name: 'Guardian',
      last_name: 'Only',
      profile_id: null,
      guardian_phone: '  +254711111111  ',
      guardian_email: ' guardian@example.test ',
    });

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts).toEqual({
      phones: ['+254711111111'],
      emails: ['guardian@example.test'],
    });
    expect(result.contacts.phones).toHaveLength(1);
    expect(result.contacts.emails).toHaveLength(1);
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
  });

  it('uses a linked guardian profile and excludes opted-out guardian records', async () => {
    const prisma = contactPrisma(
      {
        first_name: 'Linked',
        last_name: 'Guardian',
        profile_id: null,
        guardian_phone: null,
        guardian_email: null,
      },
      [
        {
          guardians: {
            user_id: 'profile-linked-guardian',
            phone_primary: ' ',
            email: null,
            sms_opt_in: true,
            email_opt_in: true,
          },
        },
        {
          guardians: {
            user_id: 'profile-opted-out',
            phone_primary: '+254722222222',
            email: 'opted-out@example.test',
            sms_opt_in: false,
            email_opt_in: false,
          },
        },
      ],
      [
        {
          id: 'profile-linked-guardian',
          phone: '+254733333333',
          email: 'linked-profile@example.test',
        },
        {
          id: 'profile-opted-out',
          phone: '+254744444444',
          email: 'also-opted-out@example.test',
        },
      ],
    );

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts).toEqual({
      phones: ['+254733333333'],
      emails: ['linked-profile@example.test'],
    });
    expect(result.contacts.phones).toHaveLength(1);
    expect(result.contacts.emails).toHaveLength(1);
  });

  it('INV-TRUTH-004 exhausts guardian pages before contact reconciliation', async () => {
    const firstPage = Array.from({ length: 25 }, (_, index) => ({
      id: `link-${index}`,
      guardians: {
        user_id: `opted-out-${index}`,
        phone_primary: null,
        email: null,
        sms_opt_in: false,
        email_opt_in: false,
      },
    }));
    const prisma = contactPrisma(
      {
        first_name: 'Late',
        last_name: 'Guardian',
        profile_id: null,
        guardian_phone: null,
        guardian_email: null,
      },
      [],
      [
        {
          id: 'late-profile',
          phone: '+254755555555',
          email: 'late@example.test',
        },
      ],
    );
    prisma.student_guardians.findMany.mockImplementation(async (args) => {
      if (args.orderBy?.id !== 'asc') return firstPage;
      return args.cursor
        ? [
            {
              id: 'link-after-cap',
              guardians: {
                user_id: 'late-profile',
                phone_primary: null,
                email: null,
                sms_opt_in: true,
                email_opt_in: true,
              },
            },
          ]
        : firstPage;
    });

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts).toEqual({
      phones: ['+254755555555'],
      emails: ['late@example.test'],
    });
  });

  it('lets an explicit opt-out veto the matching denormalized phone alias', async () => {
    const prisma = contactPrisma(
      {
        first_name: 'Opted',
        last_name: 'Out',
        profile_id: null,
        guardian_phone: '0712345678',
        guardian_email: null,
      },
      [
        {
          guardians: {
            user_id: 'guardian-opted-out',
            phone_primary: '+254712345678',
            email: null,
            sms_opt_in: false,
            email_opt_in: true,
          },
        },
      ],
      [
        {
          id: 'guardian-opted-out',
          phone: '254712345678',
          email: null,
        },
      ],
    );

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts.phones).toEqual([]);
    expect(result.contacts.phones).toHaveLength(0);
  });

  it('deduplicates national, international, and profile aliases before send', async () => {
    const prisma = contactPrisma(
      {
        first_name: 'One',
        last_name: 'Phone',
        profile_id: null,
        guardian_phone: '0803 123 4567',
        guardian_email: null,
      },
      [
        {
          guardians: {
            user_id: 'guardian-opted-in',
            phone_primary: '+2348031234567',
            email: null,
            sms_opt_in: true,
            email_opt_in: true,
          },
        },
      ],
      [
        {
          id: 'guardian-opted-in',
          phone: '234-803-123-4567',
          email: null,
        },
      ],
      'NG',
    );

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts.phones).toEqual(['+2348031234567']);
    expect(result.contacts.phones).toHaveLength(1);
  });

  it('returns explicit empty recipient sets when no contact exists anywhere', async () => {
    const prisma = contactPrisma({
      first_name: 'No',
      last_name: 'Recipient',
      profile_id: null,
      guardian_phone: null,
      guardian_email: null,
    });

    const result = await resolveInvoiceReminderContacts(
      prisma as never,
      tenantId,
      studentId,
    );

    expect(result.contacts).toEqual({ phones: [], emails: [] });
    expect(result.contacts.phones).toHaveLength(0);
    expect(result.contacts.emails).toHaveLength(0);
  });
});

describe('deliverInvoiceReminder — phone relay rejection paths', () => {
  const base = {
    channel: 'sms',
    tenantId: 'tenant-phone',
    invoiceId: 'invoice-phone',
    dispatchId: 'dispatch-phone',
  };

  afterEach(() => jest.clearAllMocks());

  it('fails without touching the provider when no usable phone survives normalization', async () => {
    const invoke = jest.fn();
    for (const phones of [undefined, [], ['   ', '']]) {
      const out = await deliverInvoiceReminder({
        ...base,
        phones,
        relay: { functions: { invoke } } as never,
      });
      // A blank guardian_phone is NOT a recipient: the bursar must be told
      // nothing was sent rather than see a fabricated success toast.
      expect(out).toEqual({
        status: 'failed',
        message: 'No phone number available',
      });
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  it('never calls the provider without a durable tenant/invoice/dispatch claim', async () => {
    const invoke = jest.fn();
    const relay = { functions: { invoke } } as never;
    for (const variant of [
      { ...base, tenantId: undefined },
      { ...base, invoiceId: undefined },
      { ...base, dispatchId: undefined },
    ]) {
      const out = await deliverInvoiceReminder({
        ...variant,
        phones: ['+254700000001'],
        relay,
      });
      // No dispatch identity => no idempotency key => a retry would double-send.
      expect(out).toEqual({
        status: 'failed',
        message: 'Messaging provider not configured',
      });
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  it('reports failed (never sent) when every relay invocation throws', async () => {
    const invoke = jest.fn().mockRejectedValue(new Error('relay unreachable'));
    const out = await deliverInvoiceReminder({
      ...base,
      phones: ['+254700000001', '+254700000002'],
      relay: { functions: { invoke } } as never,
    });
    expect(out).toEqual({
      status: 'failed',
      message: 'Failed to send reminder',
    });
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('surfaces a relay error object as failed, not as a silent success', async () => {
    const invoke = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'provider 502' } });
    const out = await deliverInvoiceReminder({
      ...base,
      channel: 'whatsapp',
      phones: ['+254700000001', '+254700000002'],
      relay: { functions: { invoke } } as never,
    });
    expect(out).toEqual({
      status: 'failed',
      message: 'Failed to send reminder',
    });
    // WhatsApp fans out in ONE relay call carrying both recipients.
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0][0]).toBe('send-whatsapp');
    expect(invoke.mock.calls[0][1].body.to).toEqual([
      '+254700000001',
      '+254700000002',
    ]);
  });

  it('reports a partial send instead of a clean success when one recipient is rejected', async () => {
    const invoke = jest.fn().mockImplementation((_fn, options) =>
      Promise.resolve({
        data: { success: options.body.phone_number === '+254700000001' },
        error: null,
      }),
    );
    const out = await deliverInvoiceReminder({
      ...base,
      phones: ['+254700000001', '+254700000002'],
      relay: { functions: { invoke } } as never,
    });
    // A provider that accepts only one of two guardians must not be reported
    // to the bursar as an unqualified "sent".
    expect(out).toEqual({ status: 'sent', message: '1 of 2 reminders sent' });
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});

describe('resolveInvoiceReminderContacts — 404 guards', () => {
  const tenantId = 'tenant-guard';
  const studentId = 'student-guard';
  const student = {
    first_name: 'Ada',
    last_name: 'Lovelace',
    profile_id: null,
    guardian_phone: '+254700000001',
    guardian_email: 'guardian@example.test',
  };

  const guardPrisma = (over: { student: unknown; tenant: unknown }) => ({
    $queryRaw: jest.fn().mockResolvedValue([]),
    students: { findFirst: jest.fn().mockResolvedValue(over.student) },
    student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findMany: jest.fn() },
    tenants: { findFirst: jest.fn().mockResolvedValue(over.tenant) },
  });

  it('404s a student missing or soft-deleted in the caller tenant', async () => {
    const prisma = guardPrisma({
      student: null,
      tenant: { country_code: 'KE' },
    });

    await expect(
      resolveInvoiceReminderContacts(prisma as never, tenantId, studentId),
    ).rejects.toBeInstanceOf(NotFoundException);

    // No second-stage contact read once the tenant-scoped student read misses.
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
  });

  it('404s when the tenant row cannot be read rather than sending uncanonicalized numbers', async () => {
    const prisma = guardPrisma({ student, tenant: null });

    await expect(
      resolveInvoiceReminderContacts(prisma as never, tenantId, studentId),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.tenants.findFirst).toHaveBeenCalledWith({
      where: { id: tenantId },
      select: { country_code: true },
    });
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
  });
});

describe('sendResolvedInvoiceReminder — dispatch claim reuse', () => {
  const TENANT = 'tenant-claim';
  const INVOICE = 'invoice-claim';
  const ORIGINAL_ENV = { ...process.env };
  const defaultLockedInvoice = {
    student_id: 'student-claim',
    status: 'pending',
    invoice_number: 'INV-9',
    total_amount: '2000.00',
    amount_paid: '500.00',
    currency: 'KES',
  };

  function setLockedInvoice(
    prisma: { $queryRaw: jest.Mock },
    overrides: Record<string, unknown> = {},
  ) {
    prisma.$queryRaw.mockImplementation((query: { strings?: string[] }) => {
      const text = query.strings?.join(' ') ?? '';
      if (text.includes('locked_invoice AS MATERIALIZED')) {
        return Promise.resolve([{ invoices: 1n }]);
      }
      if (text.includes('poisoned_invoice_relation')) {
        return Promise.resolve([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]);
      }
      if (text.includes('WITH locked_tenant AS MATERIALIZED')) {
        return Promise.resolve([{ tenants: 1n, poisoned_contacts: false }]);
      }
      if (text.includes('FROM public.invoices')) {
        return Promise.resolve([{ ...defaultLockedInvoice, ...overrides }]);
      }
      return Promise.resolve([]);
    });
  }

  function claimPrisma() {
    const prisma = {
      audit_logs: { create: jest.fn() },
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: INVOICE,
          student_id: 'student-claim',
          invoice_number: 'INV-9',
          // The reminder derives the debt from the ledger rather than trusting
          // the writer-maintained `balance` column. Decimals serialise as
          // STRINGS, which is why the helper does Decimal math, not float math.
          total_amount: '2000.00',
          amount_paid: '500.00',
          currency: 'KES',
        }),
      },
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
      tenants: {
        findFirst: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      fee_reminder_logs: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      idempotency_keys: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    Object.assign(prisma, {
      $transaction: jest.fn((work: (tx: typeof prisma) => unknown) =>
        work(prisma),
      ),
    });
    setLockedInvoice(prisma);
    return prisma;
  }

  const prismaError = (code: string, message: string) =>
    Object.assign(new Error(message), { code });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  it('H5 a hold after the reminder claim stops the relay', async () => {
    const prisma = claimPrisma();
    const invoke = jest.fn().mockResolvedValue({ data: { ok: true } });
    const read = prisma.$queryRaw.getMockImplementation();
    let held = false;
    prisma.$queryRaw.mockImplementation((query) =>
      query.strings?.join(' ').includes('bp_guardian_barred')
        ? Promise.resolve([{ guardian_hold: held }])
        : read?.(query),
    );
    prisma.fee_reminder_logs.create.mockImplementation(async () => {
      held = true;
      return { id: 'log-held', status: 'pending' };
    });
    const result = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
      'idem-0001',
    );
    expect(held).toBe(true);
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('failed');
  });

  it('AC2 a hold between phone checks suppresses even the first SMS', async () => {
    const prisma = claimPrisma();
    prisma.students.findFirst.mockResolvedValue({
      first_name: 'A',
      last_name: 'B',
    });
    prisma.student_guardians.findMany.mockResolvedValue(
      ['0712345678', '0712345679'].map((phone_primary) => ({
        guardians: { phone_primary, sms_opt_in: true, email_opt_in: false },
      })),
    );
    prisma.fee_reminder_logs.create.mockResolvedValue({ id: DISPATCH });
    const read = prisma.$queryRaw.getMockImplementation();
    let checks = 0;
    prisma.$queryRaw.mockImplementation((query) =>
      query.strings?.join(' ').includes('bp_guardian_barred')
        ? Promise.resolve([{ guardian_hold: ++checks > 1 }])
        : read?.(query),
    );
    const invoke = jest.fn();
    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
    );
    expect(checks).toBeGreaterThan(1);
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it.each(['headroom', 'profile', 'marker'] as const)(
    'AC2 email hold at %s stops the provider and is audited',
    async (step) => {
      const h = effectHarness();
      const prisma = Object.assign(claimPrisma(), {
        audit_logs: h.prisma.audit_logs,
        api_replay_external_effects: h.prisma.api_replay_external_effects,
        api_replay_effect_events: h.prisma.api_replay_effect_events,
      });
      setLockedInvoice(prisma, { organization_id: O });
      prisma.fee_reminder_logs.create.mockResolvedValue({
        id: DISPATCH,
        status: 'queued',
      });
      const read = prisma.$queryRaw.getMockImplementation();
      const point = {
        headroom: h.headroom.reserve,
        profile: h.profile.isOperationEnabled,
        marker: h.prisma.api_replay_external_effects.updateMany,
      }[step];
      prisma.$queryRaw.mockImplementation((query) =>
        query.strings?.join(' ').includes('bp_guardian_barred')
          ? Promise.resolve([
              {
                guardian_hold:
                  Boolean(point?.mock.calls.length) &&
                  query.values[4].includes('guardian@example.test'),
              },
            ])
          : read?.(query),
      );
      h.prisma.$queryRaw = prisma.$queryRaw;
      const result = await sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke: jest.fn() } } as never,
        T,
        INVOICE,
        { channel: 'email' },
        undefined,
        undefined,
        { boundary: h.service, actorId: ACTOR },
      );
      expect(point).toHaveBeenCalled();
      expect(h.provider.initiate).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'finance.reminder_contact_withheld',
        }),
      });
      expect(result.status).toBe('failed');
    },
  );

  it('REGRESSION: quotes the LEDGER debt, not the unmaintained balance column', async () => {
    // `balance` is writer-maintained, but reminders still derive from the
    // canonical total/paid pair so one stale legacy scalar cannot misquote a
    // family as owing zero.
    const invoke = jest.fn().mockResolvedValue({ data: { ok: true } });
    const prisma = claimPrisma();
    // create() is unmocked by default in claimPrisma; give it a claim row so
    // the flow proceeds to delivery.
    prisma.fee_reminder_logs.create.mockResolvedValue({
      id: 'log-ledger',
      status: 'pending',
    });

    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
      'idem-key-ledger-debt',
    );

    // The locked read must ask for ledger columns and NOT the stored balance.
    const lockedRead = prisma.$queryRaw.mock.calls.find(([query]) =>
      query.strings?.join(' ').includes('FROM public.invoices'),
    )?.[0];
    const lockedText = lockedRead?.strings?.join(' ') ?? '';
    expect(lockedText).toContain('total_amount');
    expect(lockedText).toContain('amount_paid');
    expect(lockedText).not.toMatch(/\bbalance\b/);
    // No detached weak invoice read may feed provider-visible content.
    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();

    // 2000.00 - 500.00, rendered with the currency.
    const body = JSON.stringify(invoke.mock.calls[0] ?? []);
    expect(body).toContain('KES 1500.00');
  });

  it('FR-006: an email reminder reserves its effect for the invoice school with the dispatch id as intent', async () => {
    const prisma = claimPrisma();
    setLockedInvoice(prisma, { organization_id: O });
    prisma.fee_reminder_logs.create.mockResolvedValue({
      id: DISPATCH,
      status: 'queued',
    });
    const d = emailEffectDouble();

    const out = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke: jest.fn() } } as never,
      T,
      INVOICE,
      { channel: 'email' },
      undefined,
      undefined,
      { boundary: d.boundary as never, actorId: ACTOR },
    );

    expect(out).toMatchObject({ success: true, status: 'sent' });
    expect(d.boundary.reserve).toHaveBeenCalledWith(
      expect.anything(),
      { tenantId: T, organizationId: O, actorId: ACTOR },
      expect.objectContaining({ intentId: DISPATCH }),
    );
  });

  it('FR-006: an invoice without a school cannot scope an email effect, so nothing is sent', async () => {
    const prisma = claimPrisma();
    setLockedInvoice(prisma, { organization_id: null });
    prisma.fee_reminder_logs.create.mockResolvedValue({
      id: DISPATCH,
      status: 'queued',
    });
    const d = emailEffectDouble();

    const out = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke: jest.fn() } } as never,
      T,
      INVOICE,
      { channel: 'email' },
      undefined,
      undefined,
      { boundary: d.boundary as never, actorId: ACTOR },
    );

    expect(out).toMatchObject({ success: false, status: 'failed' });
    expect(d.boundary.reserve).not.toHaveBeenCalled();
    expect(d.boundary.initiate).not.toHaveBeenCalled();
  });

  it('rejects a settled invoice under lock before claiming or calling a provider', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    setLockedInvoice(prisma, {
      status: 'paid',
      amount_paid: '2000.00',
    });

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms' },
        'settled-request',
      ),
    ).rejects.toThrow(/payable invoice with a positive exact balance/);
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('fails closed on a poisoned guardian/contact graph before claiming or delivering', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    const cleanQuery = prisma.$queryRaw.getMockImplementation()!;
    prisma.$queryRaw.mockImplementation((query: { strings?: string[] }) =>
      query.strings?.join(' ').includes('WITH locked_tenant AS MATERIALIZED')
        ? Promise.resolve([{ tenants: 1n, poisoned_contacts: true }])
        : cleanQuery(query),
    );

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms' },
        'poisoned-contact-request',
      ),
    ).rejects.toThrow(/relation ownership could not be established/);

    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('fails closed on a pre-v2 dispatch row whose content was never bound', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: 'log-sent',
      status: 'sent',
    });

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms' },
        'idem-key-replay-sent',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
      }),
    });
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
    // The whole point of the replay: the guardian is not texted twice.
    expect(invoke).not.toHaveBeenCalled();
    // Prisma runs as service_role and BYPASSES RLS — the replay read must
    // carry tenant_id or one tenant could read another's dispatch claim.
    expect(prisma.fee_reminder_logs.findFirst).toHaveBeenCalledWith({
      where: { id: expect.any(String), tenant_id: TENANT },
      select: { id: true, status: true },
    });
  });

  it('replays exact bound custom content and conflicts on changed subject or message', async () => {
    const invoke = jest.fn().mockResolvedValue({
      data: { success: true },
      error: null,
    });
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...data, status: 'queued' }),
    );

    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms', subject: 'Fees due', message: 'Please pay today.' },
      'bound-custom-key',
    );
    const binding = prisma.idempotency_keys.create.mock.calls[0][0].data
      .response as { dispatchId: string };
    prisma.idempotency_keys.findFirst.mockResolvedValue({ response: binding });
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: binding.dispatchId,
      status: 'sent',
    });
    invoke.mockClear();

    const exact = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms', subject: 'Fees due', message: 'Please pay today.' },
      'bound-custom-key',
    );
    expect(exact).toEqual({
      success: true,
      log_id: binding.dispatchId,
      status: 'sent',
    });
    expect(invoke).not.toHaveBeenCalled();

    for (const changed of [
      { channel: 'sms', subject: 'Fees overdue', message: 'Please pay today.' },
      { channel: 'sms', subject: 'Fees due', message: 'Pay tomorrow.' },
    ]) {
      await expect(
        sendResolvedInvoiceReminder(
          prisma as never,
          { functions: { invoke } } as never,
          TENANT,
          INVOICE,
          changed,
          'bound-custom-key',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        }),
      });
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  it('INV-CONC-037 takes the request-key advisory lock via $executeRaw, never $queryRaw', async () => {
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...data, status: 'queued' }),
    );

    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke: jest.fn().mockResolvedValue({}) } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms', subject: 'Fees due', message: 'Please pay today.' },
      'lock-void-key',
    );

    const sqlOf = (call: unknown[]) =>
      (call[0] as { strings?: string[] }).strings?.join(' ') ?? '';
    const bareLock = (call: unknown[]) =>
      sqlOf(call).includes('pg_advisory_xact_lock') &&
      !sqlOf(call).includes('MATERIALIZED');
    const executed = prisma.$executeRaw.mock.calls.filter(bareLock);
    // Outer delivery lock plus the request-key binding lock.
    expect(executed).toHaveLength(2);
    expect(
      executed.some(
        (c) =>
          typeof (c[0] as { values: unknown[] }).values[0] === 'string' &&
          ((c[0] as { values: string[] }).values[0] as string).startsWith(
            'invoice-reminder:v2:',
          ),
      ),
    ).toBe(true);
    expect(prisma.$queryRaw.mock.calls.filter(bareLock)).toHaveLength(0);
  });

  it('binds default-rendered state but ignores irrelevant sources behind fully custom content', async () => {
    const invoke = jest.fn().mockResolvedValue({
      data: { success: true },
      error: null,
    });
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...data, status: 'queued' }),
    );
    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms', subject: 'Fixed', message: 'Fixed body' },
      'custom-source-preservation',
    );
    const binding = prisma.idempotency_keys.create.mock.calls[0][0].data
      .response as { dispatchId: string };
    prisma.idempotency_keys.findFirst.mockResolvedValue({ response: binding });
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: binding.dispatchId,
      status: 'sent',
    });
    invoke.mockClear();
    prisma.students.findFirst.mockResolvedValue({
      first_name: 'Changed',
      last_name: 'Name',
      profile_id: null,
      guardian_phone: '+254700000001',
      guardian_email: 'guardian@example.test',
    });
    setLockedInvoice(prisma, {
      status: 'partial',
      invoice_number: 'INV-CHANGED',
      total_amount: '2100.00',
      amount_paid: '500.00',
      currency: 'UGX',
    });
    expect(invoke).not.toHaveBeenCalled();
    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms', subject: 'Fixed', message: 'Fixed body' },
        'custom-source-preservation',
      ),
    ).resolves.toMatchObject({ status: 'sent' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('conflicts when recipients or default-rendered name/balance/currency/content change', async () => {
    const invoke = jest.fn().mockResolvedValue({
      data: { success: true },
      error: null,
    });
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...data, status: 'queued' }),
    );
    await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
      'default-effect-key',
    );
    const binding = prisma.idempotency_keys.create.mock.calls[0][0].data
      .response as { dispatchId: string };
    prisma.idempotency_keys.findFirst.mockResolvedValue({ response: binding });
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: binding.dispatchId,
      status: 'sent',
    });
    invoke.mockClear();

    const originalStudent = {
      first_name: 'Ada',
      last_name: 'Lovelace',
      profile_id: null,
      guardian_phone: '+254700000001',
      guardian_email: 'guardian@example.test',
    };
    const expectMismatch = (dto: { channel: string }) =>
      expect(
        sendResolvedInvoiceReminder(
          prisma as never,
          { functions: { invoke } } as never,
          TENANT,
          INVOICE,
          dto,
          'default-effect-key',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        }),
      });

    prisma.students.findFirst.mockResolvedValue({
      ...originalStudent,
      first_name: 'Grace',
    });
    await expectMismatch({ channel: 'sms' });

    prisma.students.findFirst.mockResolvedValue(originalStudent);
    setLockedInvoice(prisma, {
      amount_paid: '600.00',
      currency: 'UGX',
    });
    await expectMismatch({ channel: 'sms' });

    setLockedInvoice(prisma);
    prisma.students.findFirst.mockResolvedValue({
      ...originalStudent,
      guardian_phone: '+254700000099',
    });
    await expectMismatch({ channel: 'sms' });

    prisma.students.findFirst.mockResolvedValue(originalStudent);
    await expectMismatch({ channel: 'email' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('propagates a non-unique-constraint claim failure without writing a reporting row', async () => {
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockRejectedValueOnce(
      prismaError('P1001', "Can't reach database server"),
    );

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke: jest.fn() } } as never,
        TENANT,
        INVOICE,
        { channel: 'email' },
        'idem-key-db-down',
      ),
    ).rejects.toThrow("Can't reach database server");

    // A non-P2002 failure is NOT a race: no read-back, no reporting write, and
    // above all no success returned to the bursar.
    expect(prisma.fee_reminder_logs.findFirst).toHaveBeenCalledTimes(3);
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });

  it('reports an unbound unique-constraint race as an in-progress conflict', async () => {
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.create.mockRejectedValueOnce(
      prismaError('P2002', 'Unique constraint failed on the fields: (`id`)'),
    );

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke: jest.fn() } } as never,
        TENANT,
        INVOICE,
        { channel: 'email' },
        'idem-key-race-lost-row',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'REMINDER_DELIVERY_ALREADY_IN_PROGRESS',
      }),
    });

    expect(prisma.fee_reminder_logs.findFirst).toHaveBeenCalledTimes(3);
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });

  it('does not acknowledge a pre-existing unbound queued claim as this effect', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst.mockResolvedValueOnce({
      id: 'other-intent',
      status: 'queued',
    });

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms', message: 'This exact content was never claimed.' },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'REMINDER_DELIVERY_ALREADY_IN_PROGRESS',
      }),
    });
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });

  it('does not acknowledge an unkeyed natural-key race as the requested effect', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'natural-winner', status: 'queued' });
    prisma.fee_reminder_logs.create.mockRejectedValueOnce(
      prismaError('P2002', 'queued reminder unique constraint'),
    );

    await expect(
      sendResolvedInvoiceReminder(
        prisma as never,
        { functions: { invoke } } as never,
        TENANT,
        INVOICE,
        { channel: 'sms' },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'REMINDER_DELIVERY_ALREADY_IN_PROGRESS',
      }),
    });
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });
});
