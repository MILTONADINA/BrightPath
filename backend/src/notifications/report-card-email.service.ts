import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { ReportCardsService } from '../academic/report-cards/report-cards.service';
import { SendReportCardDto } from './dto/send-report-card.dto';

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
  ): Promise<SendReportCardResult> {
    const tenantId = await this.resolveTenant(userId);

    const student = await this.prisma.students.findFirst({
      where: { id: dto.studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, first_name: true, last_name: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const term = await this.prisma.terms.findFirst({
      where: { id: dto.termId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!term) throw new NotFoundException('Term not found');

    const recipientName =
      dto.recipientName ?? `${student.first_name} ${student.last_name}`;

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

      const result = await this.email.sendEmail({
        to: dto.recipientEmail,
        subject: `Report Card — ${student.first_name} ${student.last_name}`,
        html: `<p>Hello ${recipientName},</p><p>Please find ${student.first_name}'s report card attached.</p>`,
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
