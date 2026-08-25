import { NotFoundException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import {
  deliverInvoiceReminder,
  resolveInvoiceReminderContacts,
  sendResolvedInvoiceReminder,
} from './finance-reminder-delivery.helper';

jest.mock('nodemailer');
const mockedNodemailer = nodemailer as jest.Mocked<typeof nodemailer>;

describe('deliverInvoiceReminder (R16-06)', () => {
  const ORIGINAL_ENV = { ...process.env };
  let sendMail: jest.Mock;

  beforeEach(() => {
    sendMail = jest.fn().mockResolvedValue({ messageId: 'm-1' });
    (mockedNodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail,
    } as unknown as nodemailer.Transporter);
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  it('returns "queued" for sms/whatsapp/in_app (backend is NOT their provider) and never sends mail', async () => {
    for (const channel of ['sms', 'whatsapp', 'in_app']) {
      const out = await deliverInvoiceReminder({ channel });
      expect(out).toEqual({ status: 'queued' });
    }
    expect(sendMail).not.toHaveBeenCalled();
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
    process.env.SMTP_HOST = 'smtp.example';
    const out = await deliverInvoiceReminder({ channel: 'email', emails: [] });
    expect(out.status).toBe('failed');
    expect(out.message).toContain('recipient');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email with recipients but no SMTP provider => failed (graceful, no send)', async () => {
    delete process.env.SMTP_HOST;
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out.status).toBe('failed');
    expect(out.message).toContain('not configured');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email with a configured provider sends and returns "sent"', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'u';
    process.env.SMTP_PASS = 'p';
    process.env.MAIL_FROM = 'fees@brightpath.africa';
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['parent@example.com'],
      subject: 'Reminder: INV-1',
      message: 'You owe 100',
    });
    expect(out).toEqual({ status: 'sent' });
    expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example',
        port: 465,
        secure: true,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'fees@brightpath.africa',
        to: ['parent@example.com'],
        subject: 'Reminder: INV-1',
        text: 'You owe 100',
      }),
    );
  });

  it('email send failure => failed without exposing provider internals', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    sendMail.mockRejectedValueOnce(new Error('smtp 550'));
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out.status).toBe('failed');
    expect(out.message).toBe('Reminder delivery failed');
    expect(out.message).not.toContain('550');
  });

  it('email uses safe subject/message defaults when omitted', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    delete process.env.SMTP_USER;
    delete process.env.MAIL_FROM;
    delete process.env.EMAIL_FROM;
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out).toEqual({ status: 'sent' });
    const arg = sendMail.mock.calls[0][0];
    expect(arg.from).toBe('no-reply@brightpath.africa');
    expect(typeof arg.subject).toBe('string');
    expect(typeof arg.text).toBe('string');
    // No SMTP_USER => auth omitted (undefined), default port 587 (secure false).
    expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false, auth: undefined }),
    );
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

  function claimPrisma() {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: INVOICE,
          student_id: 'student-claim',
          invoice_number: 'INV-9',
          // The reminder derives the debt from the ledger rather than reading
          // the stored `balance` column, which the live database never
          // computes (is_generated = NEVER, no default) even though
          // schema.prisma declares it dbgenerated. Decimals serialise as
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
    };
    Object.assign(prisma, {
      $transaction: jest.fn((work: (tx: typeof prisma) => unknown) =>
        work(prisma),
      ),
    });
    return prisma;
  }

  const prismaError = (code: string, message: string) =>
    Object.assign(new Error(message), { code });

  beforeEach(() => {
    // Keep email delivery deterministic: no ambient SMTP provider.
    delete process.env.SMTP_HOST;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  it('REGRESSION: quotes the LEDGER debt, not the unmaintained balance column', async () => {
    // schema.prisma declares invoices.balance
    // @default(dbgenerated("(total_amount - amount_paid)")), so Prisma omits it
    // from INSERTs — but the live column is is_generated = NEVER with no
    // default, so nothing ever computes it. Reading it told a family their
    // outstanding balance was "KES 0" and asked them to pay that.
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

    // The read must ask for the ledger columns and NOT the stored balance.
    const select = prisma.invoices.findFirst.mock.calls[0][0].select;
    expect(select.total_amount).toBe(true);
    expect(select.amount_paid).toBe(true);
    expect(select.balance).toBeUndefined();

    // 2000.00 - 500.00, rendered with the currency.
    const body = JSON.stringify(invoke.mock.calls[0] ?? []);
    expect(body).toContain('KES 1500.00');
  });

  it('replays an already-sent dispatch claim without re-delivering', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: 'log-sent',
      status: 'sent',
    });

    const res = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
      'idem-key-replay-sent',
    );

    expect(res).toEqual({
      success: true,
      log_id: 'log-sent',
      status: 'sent',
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

  it('does not turn a previously failed claim into a success on replay', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst.mockResolvedValue({
      id: 'log-failed',
      status: 'failed',
    });

    const res = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
      'idem-key-replay-failed',
    );

    expect(res).toEqual({
      success: false,
      log_id: 'log-failed',
      status: 'failed',
    });
    expect(prisma.fee_reminder_logs.create).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('a losing concurrent retry reuses the winner dispatch row, not a fresh identity', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst
      .mockResolvedValueOnce(null) // nothing claimed yet
      .mockResolvedValueOnce(null) // no queued natural-key claim yet
      .mockResolvedValueOnce({ id: 'winner-log', status: 'queued' });
    prisma.fee_reminder_logs.create.mockRejectedValueOnce(
      prismaError('P2002', 'Unique constraint failed on the fields: (`id`)'),
    );

    const res = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'email' },
      'idem-key-race',
    );

    expect(prisma.fee_reminder_logs.create).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      success: true,
      log_id: 'winner-log',
      status: 'queued',
    });
    // Only the INSERT winner owns provider I/O. The loser observes its durable
    // state and must not repeat either delivery or the reporting transition.
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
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
    expect(prisma.fee_reminder_logs.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });

  it('rethrows the unique-constraint error when no winning claim can be read back', async () => {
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
    ).rejects.toMatchObject({ code: 'P2002' });

    expect(prisma.fee_reminder_logs.findFirst).toHaveBeenCalledTimes(4);
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });

  it('an unkeyed natural-key race also leaves provider I/O to one writer', async () => {
    const invoke = jest.fn();
    const prisma = claimPrisma();
    prisma.fee_reminder_logs.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'natural-winner', status: 'queued' });
    prisma.fee_reminder_logs.create.mockRejectedValueOnce(
      prismaError('P2002', 'queued reminder unique constraint'),
    );

    const result = await sendResolvedInvoiceReminder(
      prisma as never,
      { functions: { invoke } } as never,
      TENANT,
      INVOICE,
      { channel: 'sms' },
    );

    expect(result).toEqual({
      success: true,
      log_id: 'natural-winner',
      status: 'queued',
    });
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.update).not.toHaveBeenCalled();
  });
});
