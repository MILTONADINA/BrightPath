import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../queue.constants';
import { EmailService } from '../../communication/email/email.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Email Queue Processor
 * Handles sending emails asynchronously via the EmailService
 */
@Processor(QUEUE_NAMES.EMAIL)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing email job ${job.id}: ${job.name}`);

    try {
      switch (job.name) {
        case 'send-email':
          return await this.sendEmail(job.data);
        case 'send-template-email':
          return await this.sendTemplateEmail(job.data);
        case 'send-bulk-email':
          return await this.sendBulkEmail(job.data);
        default:
          throw new Error(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      this.logger.error(`Email job ${job.id} failed:`, error);
      throw error;
    }
  }

  private async sendEmail(data: {
    to: string | string[];
    subject: string;
    html?: string;
    text?: string;
    tenantId?: string;
  }): Promise<{ success: boolean; messageId?: string }> {
    const result = await this.emailService.sendEmail({
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
    });

    // Log to database if tenantId provided
    if (data.tenantId && result.success) {
      const recipientCount = Array.isArray(data.to) ? data.to.length : 1;
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: data.tenantId,
          broadcast_type: 'email',
          subject: data.subject,
          content: data.html || data.text || '',
          recipient_count: recipientCount,
          sent_count: recipientCount,
          delivered_count: recipientCount,
          initiated_by: '00000000-0000-0000-0000-000000000000', // System
          sent_at: new Date(),
          channels: ['email'],
        },
      });
    }

    return {
      success: result.success,
      messageId: result.messageId,
    };
  }

  private async sendTemplateEmail(data: {
    to: string | string[];
    template: string;
    context: Record<string, any>;
    subject: string;
    tenantId?: string;
  }): Promise<{ success: boolean; messageId?: string }> {
    const result = await this.emailService.sendTemplateEmail(
      data.to,
      data.template,
      data.context,
      data.subject,
      data.tenantId,
    );

    return {
      success: result.success,
      messageId: result.messageId,
    };
  }

  private async sendBulkEmail(data: {
    recipients: Array<{ email: string; name?: string }>;
    subject: string;
    html: string;
    tenantId?: string;
  }): Promise<{ sent: number; failed: number }> {
    return this.emailService.sendBulkEmail(
      data.recipients,
      data.subject,
      data.html,
      data.tenantId,
    );
  }
}
