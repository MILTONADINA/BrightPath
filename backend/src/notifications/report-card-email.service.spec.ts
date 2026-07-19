import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReportCardEmailService } from './report-card-email.service';

const TENANT = '11111111-1111-1111-1111-111111111111';
const USER = '22222222-2222-2222-2222-222222222222';
const STUDENT = '33333333-3333-3333-3333-333333333333';
const TERM = '44444444-4444-4444-4444-444444444444';

const dto = {
  studentId: STUDENT,
  termId: TERM,
  recipientEmail: 'parent@example.com',
};

describe('ReportCardEmailService', () => {
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
    terms: { findFirst: jest.Mock };
    report_card_email_log: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let email: { sendEmail: jest.Mock };
  let reportCards: { generateReportCard: jest.Mock };
  let service: ReportCardEmailService;

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: STUDENT,
          first_name: 'Ada',
          last_name: 'Lee',
        }),
      },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: TERM }) },
      report_card_email_log: {
        // Idempotency dedup: no prior log in the happy path → proceeds to create.
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'log1' }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    reportCards = {
      generateReportCard: jest.fn().mockResolvedValue(Buffer.from('PDF')),
    };
    service = new ReportCardEmailService(
      prisma as never,
      email as never,
      reportCards as never,
    );
  });

  it('renders the PDF, emails it as an attachment, and logs sent (tenant from JWT)', async () => {
    const res = await service.send(USER, dto);
    // Student lookup is tenant-scoped and excludes soft-deleted students
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: STUDENT, tenant_id: TENANT, deleted_at: null },
      select: { id: true, first_name: true, last_name: true },
    });
    expect(
      prisma.report_card_email_log.create.mock.calls[0][0].data.tenant_id,
    ).toBe(TENANT);
    expect(reportCards.generateReportCard).toHaveBeenCalledWith(
      STUDENT,
      TERM,
      TENANT,
    );
    const emailArg = email.sendEmail.mock.calls[0][0];
    expect(emailArg.attachments[0].contentType).toBe('application/pdf');
    expect(
      prisma.report_card_email_log.update.mock.calls[0][0].data.status,
    ).toBe('sent');
    expect(res.status).toBe('sent');
  });

  it('is idempotent: a recent queued/sent log short-circuits without re-emailing', async () => {
    // A double-submit must not re-render+re-email the same PDF or double-log it.
    // A recent log on (tenant_id, student_id, term_id, recipient_email) returns
    // its id idempotently — no PDF generated, no email sent, no new log created.
    prisma.report_card_email_log.findFirst.mockResolvedValue({
      id: 'prior-log',
      status: 'sent',
    });

    const res = await service.send(USER, dto);

    expect(res).toEqual({ success: true, logId: 'prior-log', status: 'sent' });
    expect(prisma.report_card_email_log.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          student_id: STUDENT,
          term_id: TERM,
          recipient_email: dto.recipientEmail,
          status: { in: ['queued', 'sent'] },
        }),
      }),
    );
    expect(prisma.report_card_email_log.create).not.toHaveBeenCalled();
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it('throws Forbidden when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.send(USER, dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws NotFound when the student is outside the tenant', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.send(USER, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('throws NotFound for a soft-deleted student (excluded by deleted_at: null)', async () => {
    // The deleted_at: null filter yields no row for a soft-deleted student,
    // so no report card is generated or emailed.
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.send(USER, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: STUDENT, tenant_id: TENANT, deleted_at: null },
      select: { id: true, first_name: true, last_name: true },
    });
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('logs failed and rethrows when PDF generation throws', async () => {
    reportCards.generateReportCard.mockRejectedValue(new Error('boom'));
    await expect(service.send(USER, dto)).rejects.toThrow('boom');
    expect(
      prisma.report_card_email_log.update.mock.calls[0][0].data.status,
    ).toBe('failed');
  });

  it('throws NotFound when the term is outside the tenant', async () => {
    prisma.terms.findFirst.mockResolvedValue(null);
    await expect(service.send(USER, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('logs failed (no sent_at) when the email send returns success:false', async () => {
    email.sendEmail.mockResolvedValue({
      success: false,
      error: 'SMTP refused',
    });

    const res = await service.send(USER, dto);

    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.status).toBe('failed');
    expect(updateData.sent_at).toBeNull();
    expect(updateData.error).toBe('SMTP refused');
    expect(res).toEqual({ success: false, logId: 'log1', status: 'failed' });
  });

  it('defaults the failure error message when the provider omits one', async () => {
    email.sendEmail.mockResolvedValue({ success: false });

    await service.send(USER, dto);

    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.error).toBe('Send failed');
  });

  it('uses an explicit recipientName when supplied', async () => {
    await service.send(USER, { ...dto, recipientName: 'Guardian Joe' });

    const createData =
      prisma.report_card_email_log.create.mock.calls[0][0].data;
    expect(createData.recipient_name).toBe('Guardian Joe');
  });

  it('HTML-escapes attacker-controlled names in the email subject and body', async () => {
    // first_name/last_name are stored, attacker-settable via registration/CSV
    // import; recipientName is DTO-supplied. All must be escaped before entering
    // the raw HTML body/subject, or a parent's inbox receives injected markup
    // (phishing anchor / tracking-beacon <img>).
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      first_name: '<img src=x onerror=alert(1)>',
      last_name: '<a href="https://evil">L</a>',
    });

    await service.send(USER, {
      ...dto,
      recipientName: '<script>steal()</script>',
    });

    const emailArg = email.sendEmail.mock.calls[0][0];
    // No raw angle-bracket markup survives into subject or html.
    expect(emailArg.subject).not.toContain('<img');
    expect(emailArg.subject).toContain('&lt;img');
    expect(emailArg.html).not.toContain('<img');
    expect(emailArg.html).not.toContain('<script>');
    expect(emailArg.html).toContain('&lt;img');
    expect(emailArg.html).toContain('&lt;script&gt;');
  });

  it('falls back to a generic message when a non-Error is thrown', async () => {
    reportCards.generateReportCard.mockRejectedValue('plain string');
    await expect(service.send(USER, dto)).rejects.toBe('plain string');
    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.error).toBe('Unknown error');
  });
});
