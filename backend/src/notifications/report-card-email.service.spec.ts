import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReportCardEmailService } from './report-card-email.service';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

// Follow-up 2 (FR-014): these cases exercise delivery once the publication
// gate admits (every covered grade published to a learner/guardian audience,
// which no FIRST_SCHOOL_PORTAL_V1 grade is). The gate itself is proved in
// learner-grade-notification.FR-014.spec.ts.
jest.mock('../academic-publication/learner-grade-publication.helper', () => ({
  ...jest.requireActual(
    '../academic-publication/learner-grade-publication.helper',
  ),
  assertLearnerGradesPublished: jest.fn().mockResolvedValue(undefined),
}));

// The live grant re-read is proved in report-card-email-grant-recheck.
jest.mock('./report-card-email-authz.helper', () => ({
  ...jest.requireActual('./report-card-email-authz.helper'),
  assertSendGrantStillHeld: jest.fn().mockResolvedValue(undefined),
}));

const AUTHORITY = {
  schoolId: 'school-1',
  byNamedGrant: false,
  sessionId: null,
};
const TENANT = '11111111-1111-1111-1111-111111111111';
const USER = '22222222-2222-2222-2222-222222222222';
const STUDENT = '33333333-3333-3333-3333-333333333333';
const TERM = '44444444-4444-4444-4444-444444444444';
const STAFF = '55555555-5555-5555-5555-555555555555';

const dto = {
  studentId: STUDENT,
  termId: TERM,
  recipientEmail: 'parent@example.com',
};

describe('ReportCardEmailService', () => {
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
    student_guardians: { findFirst: jest.Mock };
    student_enrollments: { findMany: jest.Mock };
    staff: { findFirst: jest.Mock };
    timetable_entries: { findFirst: jest.Mock };
    class_subjects: { findFirst: jest.Mock };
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
    prisma = staffedAt(
      {
        $transaction: jest.fn(),
        $queryRaw: jest.fn().mockResolvedValue([]),
        $executeRaw: jest.fn().mockResolvedValue(1),
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        },
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: STUDENT,
            first_name: 'Ada',
            last_name: 'Lee',
            guardian_email: dto.recipientEmail,
          }),
        },
        student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
        student_enrollments: {
          findMany: jest.fn().mockResolvedValue([
            {
              class_section_id: 'class-a',
              class_sections: { class_teacher_id: STAFF },
            },
          ]),
        },
        staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
        timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
        class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: TERM }) },
        report_card_email_log: {
          // Idempotency dedup: no prior log in the happy path → proceeds to create.
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'log1' }),
          update: jest.fn().mockResolvedValue({}),
        },
      },
      'school-1',
    );
    prisma.$transaction.mockImplementation(
      async (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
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
    const res = await service.send(USER, dto, ['teacher'], AUTHORITY);
    // Student lookup is tenant-scoped and excludes soft-deleted students
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: 'school-1',
        deleted_at: null,
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        guardian_email: true,
      },
    });
    expect(
      prisma.report_card_email_log.create.mock.calls[0][0].data.tenant_id,
    ).toBe(TENANT);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(
      (
        prisma.$executeRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join(''),
    ).toContain('pg_advisory_xact_lock');
    expect(reportCards.generateReportCard).toHaveBeenCalledWith(
      STUDENT,
      TERM,
      TENANT,
    );
    const emailArg = email.sendEmail.mock.calls[0][0];
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    expect(emailArg.to).toBe(dto.recipientEmail);
    expect(emailArg.attachments).toHaveLength(1);
    expect(emailArg.attachments[0].filename).toBe(`report-card-${STUDENT}.pdf`);
    expect(emailArg.attachments[0].contentType).toBe('application/pdf');
    expect(
      prisma.report_card_email_log.update.mock.calls[0][0].data.status,
    ).toBe('sent');
    // INV-TENANCY-001: the outcome write is predicated on the caller tenant.
    expect(prisma.report_card_email_log.update.mock.calls[0][0].where).toEqual({
      id: 'log1',
      tenant_id: TENANT,
    });
    expect(res).toEqual({ success: true, logId: 'log1', status: 'sent' });
  });

  it('rejects an arbitrary external recipient before rendering or logging', async () => {
    const exfiltration = { ...dto, recipientEmail: 'exfiltration@evil.test' };

    await expect(
      service.send(USER, exfiltration, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.student_guardians.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        student_id: STUDENT,
        guardians: {
          tenant_id: TENANT,
          email: {
            equals: 'exfiltration@evil.test',
            mode: 'insensitive',
          },
        },
      },
      select: {
        guardians: { select: { id: true, user_id: true, email_opt_in: true } },
      },
    });
    expect(prisma.report_card_email_log.create).toHaveBeenCalledTimes(0);
    expect(reportCards.generateReportCard).toHaveBeenCalledTimes(0);
    expect(email.sendEmail).toHaveBeenCalledTimes(0);
  });

  it('honors a linked guardian email opt-out over the legacy fallback', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue({
      guardians: { id: 'g-1', user_id: null, email_opt_in: false },
    });

    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toThrow('Guardian has not opted in to email');

    expect(prisma.report_card_email_log.create).toHaveBeenCalledTimes(0);
    expect(email.sendEmail).toHaveBeenCalledTimes(0);
  });

  it('preserves delivery to an opted-in linked guardian address', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      first_name: 'Ada',
      last_name: 'Lee',
      guardian_email: null,
    });
    prisma.student_guardians.findFirst.mockResolvedValue({
      guardians: { id: 'g-1', user_id: null, email_opt_in: true },
    });

    const out = await service.send(USER, dto, ['teacher'], AUTHORITY);

    expect(out).toEqual({ success: true, logId: 'log1', status: 'sent' });
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    expect(email.sendEmail.mock.calls[0][0].to).toBe('parent@example.com');
    expect(prisma.report_card_email_log.create).toHaveBeenCalledTimes(1);
  });

  it('preserves delivery by a teacher assigned through the timetable', async () => {
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'student-section',
        class_sections: { class_teacher_id: 'another-teacher' },
      },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-staff-row' });
    prisma.timetable_entries.findFirst.mockResolvedValue({
      id: 'owned-timetable-slot',
    });

    const out = await service.send(USER, dto, ['teacher'], AUTHORITY);

    expect(prisma.timetable_entries.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        teacher_id: 'teacher-staff-row',
        class_section_id: { in: ['student-section'] },
      },
      select: { id: true },
    });
    expect(prisma.class_subjects.findFirst).toHaveBeenCalledTimes(0);
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    expect(email.sendEmail.mock.calls[0][0].to).toBe(dto.recipientEmail);
    expect(out).toEqual({ success: true, logId: 'log1', status: 'sent' });
  });

  it('preserves a homeroom teacher whose class stores the staff id', async () => {
    prisma.student_enrollments.findMany.mockResolvedValueOnce([
      {
        class_section_id: 'homeroom-section',
        class_sections: { class_teacher_id: STAFF },
      },
    ]);

    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).resolves.toEqual({
      success: true,
      logId: 'log1',
      status: 'sent',
    });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        deleted_at: null,
        OR: [{ user_id: USER }, { profile_id: USER }],
      },
      select: { id: true },
    });
    expect(prisma.timetable_entries.findFirst).not.toHaveBeenCalled();
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('preserves delivery by a teacher assigned through class subjects', async () => {
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'subject-section',
        class_sections: { class_teacher_id: 'another-teacher' },
      },
    ]);
    prisma.class_subjects.findFirst.mockResolvedValue({
      id: 'owned-subject-assignment',
    });

    const out = await service.send(USER, dto, ['teacher'], AUTHORITY);

    expect(prisma.class_subjects.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        teacher_id: USER,
        class_section_id: { in: ['subject-section'] },
        AND: [
          {
            class_sections: {
              OR: [
                { classes: { organization_id: { in: ['school-1'] } } },
                { programs: { organization_id: { in: ['school-1'] } } },
              ],
            },
          },
        ],
      },
      select: { id: true },
    });
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    expect(email.sendEmail.mock.calls[0][0].to).toBe(dto.recipientEmail);
    expect(out).toEqual({ success: true, logId: 'log1', status: 'sent' });
  });

  it('INV-TRUTH-004: honors a homeroom assignment beyond the old enrolment cap', async () => {
    const enrollments = [
      ...Array.from({ length: 100 }, (_, i) => ({
        class_section_id: `historical-${i}`,
        class_sections: { class_teacher_id: 'another-teacher' },
      })),
      {
        class_section_id: 'assigned-after-old-cap',
        class_sections: { class_teacher_id: STAFF },
      },
    ];
    prisma.student_enrollments.findMany.mockImplementationOnce(async (args) =>
      args.take ? enrollments.slice(0, args.take) : enrollments,
    );

    const result = await service.send(USER, dto, ['teacher'], AUTHORITY);

    expect(result).toEqual({ success: true, logId: 'log1', status: 'sent' });
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    expect(prisma.staff.findFirst).toHaveBeenCalledTimes(1);
  });

  it.each(['admin', 'school_admin', 'principal'] as const)(
    'preserves tenant-wide report delivery for %s',
    async (role) => {
      const out = await service.send(USER, dto, [role], AUTHORITY);

      expect(prisma.student_enrollments.findMany).toHaveBeenCalledTimes(0);
      expect(prisma.staff.findFirst).toHaveBeenCalledTimes(0);
      expect(email.sendEmail).toHaveBeenCalledTimes(1);
      expect(email.sendEmail.mock.calls[0][0].to).toBe(dto.recipientEmail);
      expect(out).toEqual({ success: true, logId: 'log1', status: 'sent' });
    },
  );

  it('rejects a teacher with no assignment to the student active section', async () => {
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'victim-section',
        class_sections: { class_teacher_id: 'victim-homeroom-teacher' },
      },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'attacker-staff-row' });
    prisma.timetable_entries.findFirst.mockResolvedValue(null);
    prisma.class_subjects.findFirst.mockResolvedValue(null);

    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toThrow('You can only send reports for your students');

    expect(prisma.timetable_entries.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.class_subjects.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.report_card_email_log.create).toHaveBeenCalledTimes(0);
    expect(reportCards.generateReportCard).toHaveBeenCalledTimes(0);
    expect(email.sendEmail).toHaveBeenCalledTimes(0);
  });

  it('rejects a teacher when the student has no active enrolment', async () => {
    prisma.student_enrollments.findMany.mockResolvedValue([]);

    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.staff.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.report_card_email_log.create).toHaveBeenCalledTimes(0);
    expect(email.sendEmail).toHaveBeenCalledTimes(0);
  });

  it('is idempotent: a recent queued/sent log short-circuits without re-emailing', async () => {
    // A double-submit must not re-render+re-email the same PDF or double-log it.
    // A recent log on (tenant_id, student_id, term_id, recipient_email) returns
    // its id idempotently — no PDF generated, no email sent, no new log created.
    prisma.report_card_email_log.findFirst.mockResolvedValue({
      id: 'prior-log',
      status: 'sent',
    });

    const res = await service.send(USER, dto, ['teacher'], AUTHORITY);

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
    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws NotFound when the student is outside the tenant', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('throws NotFound for a soft-deleted student (excluded by deleted_at: null)', async () => {
    // The deleted_at: null filter yields no row for a soft-deleted student,
    // so no report card is generated or emailed.
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: 'school-1',
        deleted_at: null,
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        guardian_email: true,
      },
    });
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('logs failed and rethrows when PDF generation throws', async () => {
    reportCards.generateReportCard.mockRejectedValue(new Error('boom'));
    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toThrow('boom');
    expect(
      prisma.report_card_email_log.update.mock.calls[0][0].data.status,
    ).toBe('failed');
    // INV-TENANCY-001: the failure write is predicated on the caller tenant.
    expect(prisma.report_card_email_log.update.mock.calls[0][0].where).toEqual({
      id: 'log1',
      tenant_id: TENANT,
    });
  });

  it('throws NotFound when the term is outside the tenant', async () => {
    prisma.terms.findFirst.mockResolvedValue(null);
    await expect(
      service.send(USER, dto, ['teacher'], AUTHORITY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
  });

  it('logs failed (no sent_at) when the email send returns success:false', async () => {
    email.sendEmail.mockResolvedValue({
      success: false,
      error: 'SMTP refused',
    });

    const res = await service.send(USER, dto, ['teacher'], AUTHORITY);

    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.status).toBe('failed');
    expect(updateData.sent_at).toBeNull();
    expect(updateData.error).toBe('SMTP refused');
    expect(res).toEqual({ success: false, logId: 'log1', status: 'failed' });
  });

  it('defaults the failure error message when the provider omits one', async () => {
    email.sendEmail.mockResolvedValue({ success: false });

    await service.send(USER, dto, ['teacher'], AUTHORITY);

    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.error).toBe('Send failed');
  });

  it('uses an explicit recipientName when supplied', async () => {
    await service.send(
      USER,
      { ...dto, recipientName: 'Guardian Joe' },
      ['teacher'],
      AUTHORITY,
    );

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
      guardian_email: dto.recipientEmail,
    });

    await service.send(
      USER,
      {
        ...dto,
        recipientName: '<script>steal()</script>',
      },
      ['teacher'],
      AUTHORITY,
    );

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
    await expect(service.send(USER, dto, ['teacher'], AUTHORITY)).rejects.toBe(
      'plain string',
    );
    const updateData =
      prisma.report_card_email_log.update.mock.calls[0][0].data;
    expect(updateData.error).toBe('Unknown error');
  });
});
