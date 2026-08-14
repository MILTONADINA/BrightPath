import * as nodemailer from 'nodemailer';
import {
  deliverInvoiceReminder,
  resolveInvoiceReminderContacts,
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

  it('email send failure => failed with the provider error surfaced', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    sendMail.mockRejectedValueOnce(new Error('smtp 550'));
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out.status).toBe('failed');
    expect(out.message).toBe('smtp 550');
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
      take: 26,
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
