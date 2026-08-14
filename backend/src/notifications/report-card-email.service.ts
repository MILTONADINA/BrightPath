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
import type { AppRole } from '../auth/app-roles';
import {
  assertReportCardRecipient,
  assertReportCardStudentAccess,
} from './report-card-email-authz.helper';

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
  ): Promise<SendReportCardResult> {
    const tenantId = await this.resolveTenant(userId);

    const student = await this.prisma.students.findFirst({
      where: { id: dto.studentId, tenant_id: tenantId, deleted_at: null },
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
    await assertReportCardStudentAccess(
      this.prisma,
      tenantId,
      student.id,
      userId,
      roles,
    );

    const term = await this.prisma.terms.findFirst({
      where: { id: dto.termId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!term) throw new NotFoundException('Term not found');

    const recipientName =
      dto.recipientName ?? `${student.first_name} ${student.last_name}`;

    // Idempotency: a double-submit must not re-render+re-email the same PDF and
    // double-log it. Detect a recent log on the natural key (tenant_id,
    // student_id, term_id, recipient_email) within a short window and return its
    // id idempotently. Skip already-failed rows so a genuine retry can re-send.
    // FOLLOWUP(owner migration): a partial unique index on
    // (tenant_id, student_id, term_id, recipient_email) WHERE status <> 'failed'
    // makes this atomic (closes the read-then-create TOCTOU under concurrency).
    const dedupWindow = new Date(Date.now() - 5 * 60 * 1000);
    const priorLog = await this.prisma.report_card_email_log.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: dto.studentId,
        term_id: dto.termId,
        recipient_email: dto.recipientEmail,
        status: { in: ['queued', 'sent'] },
        created_at: { gte: dedupWindow },
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, status: true },
    });
    if (priorLog) {
      return { success: true, logId: priorLog.id, status: priorLog.status };
    }

    const log = await this.prisma.report_card_email_log.create({
      data: {
        tenant_id: tenantId,
        student_id: dto.studentId,
        term_id: dto.termId,
        recipient_email: dto.recipientEmail,
        recipient_name: recipientName,
        status: 'queued',
        sent_by: userId,
      },
    });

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
        where: { id: log.id },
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
        where: { id: log.id },
        data: { status: 'failed', error: message, updated_at: new Date() },
      });
      throw err;
    }
  }
}
