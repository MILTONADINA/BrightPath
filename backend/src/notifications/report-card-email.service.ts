import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { ReportCardsService } from '../academic/report-cards/report-cards.service';
import { SendReportCardDto } from './dto/send-report-card.dto';
import { escapeHtml } from '../common/escape-html';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import {
  assertReportCardRecipient,
  assertReportCardStudentAccess,
} from './report-card-email-authz.helper';
import { reserveReportCardEmail } from './report-card-email-reservation.helper';
import { assertLearnerGradesPublished } from '../academic-publication/learner-grade-publication.helper';
import { reportCardCoveredGrades } from './learner-grade-notification-coverage.helper';

/** The one school the send grant was checked at, and how the caller got in. */
export interface ReportCardSendAuthority {
  schoolId: string | undefined;
  byNamedGrant: boolean;
}

export interface SendReportCardResult {
  success: boolean;
  logId: string;
  status: string;
}

/**
 * Renders a student's report-card PDF (reusing ReportCardsService) and emails it
 * as an attachment, recording every attempt in report_card_email_log. Tenant is
 * always the caller's JWT tenant (sub -> profiles.tenant_id), never the body,
 * and the student/term are verified to belong to that tenant before any send.
 */
@Injectable()
export class ReportCardEmailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly reportCards: ReportCardsService,
  ) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not found or no tenant assigned');
    }
    return profile.tenant_id;
  }

  async send(
    userId: string,
    dto: SendReportCardDto,
    roles: AppRole[],
    authority?: ReportCardSendAuthority,
  ): Promise<SendReportCardResult> {
    const tenantId = await this.resolveTenant(userId);
    // No school was decided: nothing to scope the learner to, so refuse.
    if (authority && !authority.schoolId) {
      throw new NotFoundException('Student not found');
    }

    const student = await this.prisma.students.findFirst({
      where: {
        id: dto.studentId,
        tenant_id: tenantId,
        deleted_at: null,
        // A grant at one school never sends another school's report card.
        ...(authority?.schoolId ? { organization_id: authority.schoolId } : {}),
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        guardian_email: true,
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    await assertReportCardRecipient(
      this.prisma,
      tenantId,
      student,
      dto.recipientEmail,
    );
    // FR-024: capability plus current relationship. A caller admitted by the
    // named grant gets no role-wide reach: the teaching assignment is required.
    await assertReportCardStudentAccess(
      this.prisma,
      tenantId,
      student.id,
      userId,
      authority?.byNamedGrant ? [APP_ROLES.TEACHER] : roles,
    );

    const term = await this.prisma.terms.findFirst({
      where: { id: dto.termId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!term) throw new NotFoundException('Term not found');
    // Follow-up 2 (FR-014, FR-009): a report card tells a guardian grades, so
    // it is refused unless every grade of the term is published to them
    // through academic-publication; today it refuses before the queued row.
    await assertLearnerGradesPublished(this.prisma, tenantId, () =>
      reportCardCoveredGrades(this.prisma, tenantId, student.id, term.id),
    );

    const recipientName =
      dto.recipientName ?? `${student.first_name} ${student.last_name}`;

    // The database serializes this time-windowed read/create decision. Sending
    // remains outside the transaction, after the queued claim is committed.
    const reservation = await reserveReportCardEmail(this.prisma, {
      tenantId,
      studentId: dto.studentId,
      termId: dto.termId,
      recipientEmail: dto.recipientEmail,
      recipientName,
      sentBy: userId,
    });
    const log = reservation.log;
    if (!reservation.reserved) {
      return { success: true, logId: log.id, status: log.status };
    }

    try {
      const pdf = await this.reportCards.generateReportCard(
        dto.studentId,
        dto.termId,
        tenantId,
      );

      // Escape every attacker-settable value (recipientName is DTO-supplied;
      // first_name/last_name are stored, settable via registration/CSV import)
      // before it enters the subject/HTML body — this send bypasses
      // EmailTemplatesService.renderTemplate, so escape here to prevent
      // stored/reflected HTML & link injection into the recipient's inbox.
      const safeRecipientName = escapeHtml(recipientName);
      const safeFirstName = escapeHtml(student.first_name ?? '');
      const safeLastName = escapeHtml(student.last_name ?? '');

      const result = await this.email.sendEmail({
        to: dto.recipientEmail,
        subject: `Report Card — ${safeFirstName} ${safeLastName}`,
        html: `<p>Hello ${safeRecipientName},</p><p>Please find ${safeFirstName}'s report card attached.</p>`,
        attachments: [
          {
            filename: `report-card-${dto.studentId}.pdf`,
            content: pdf,
            contentType: 'application/pdf',
          },
        ],
      });

      const status = result.success ? 'sent' : 'failed';
      await this.prisma.report_card_email_log.update({
        where: { id: log.id, tenant_id: tenantId },
        data: {
          status,
          sent_at: result.success ? new Date() : null,
          error: result.success ? null : (result.error ?? 'Send failed'),
          updated_at: new Date(),
        },
      });

      return { success: result.success, logId: log.id, status };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      await this.prisma.report_card_email_log.update({
        where: { id: log.id, tenant_id: tenantId },
        data: { status: 'failed', error: message, updated_at: new Date() },
      });
      throw err;
    }
  }
}
