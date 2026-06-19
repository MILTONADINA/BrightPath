import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { QueueJob } from './queue-job.interface';
import { EmailService } from '../../communication/email/email.service';
import { PrismaService } from '../../prisma/prisma.service';

/** Job data types for type safety */
interface SendEmailData {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  tenantId?: string;
}

interface SendTemplateEmailData {
  to: string | string[];
  template: string;
  context: Record<string, unknown>;
  subject: string;
  tenantId?: string;
}

interface SendBulkEmailData {
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  html: string;
  tenantId?: string;
}

/**
 * Email Queue Processor
 * Handles sending emails. Invoked by JobDrainService with a job shim
 * `{ name, data }` for each drained `job_queue` row of queue 'email'.
 */
@Injectable()
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly prisma: PrismaService,
  ) {}

  async process(job: QueueJob): Promise<unknown> {
    this.logger.log(`Processing email job ${job.id}: ${job.name}`);

    try {
      switch (job.name) {
        case 'send-email':
          return await this.sendEmail(job.data as SendEmailData);
        case 'send-template-email':
          return await this.sendTemplateEmail(
            job.data as SendTemplateEmailData,
          );
        case 'send-bulk-email':
          return await this.sendBulkEmail(job.data as SendBulkEmailData);
        default:
          throw new InternalServerErrorException(
            `Unknown job type: ${job.name}`,
          );
      }
    } catch (error) {
      this.logger.error(`Email job ${job.id} failed:`, error);
      throw error;
    }
  }

  private async sendEmail(data: SendEmailData): Promise<{
    success: boolean;
    messageId?: string;
  }> {
    const result = await this.emailService.sendEmail({
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
    });

    // EmailService catches send errors internally and returns
    // { success: false } (permanent error, exhausted transient retries, or
    // EMAIL_NOT_CONFIGURED). Throw so JobDrainService reschedules with backoff
    // instead of marking the durable job_queue row 'completed' (lost delivery).
    if (!result.success) {
      throw new Error(
        `Email delivery failed: ${result.error ?? 'unknown error'}`,
      );
    }

    // Log to database if tenantId provided
    if (data.tenantId) {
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
          initiated_by: '00000000-0000-0000-0000-000000000000',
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

  private async sendTemplateEmail(data: SendTemplateEmailData): Promise<{
    success: boolean;
    messageId?: string;
  }> {
    const result = await this.emailService.sendTemplateEmail(
      data.to,
      data.template,
      data.context,
      data.subject,
      data.tenantId,
    );

    // Throw on failure so the durable job retries with backoff rather than
    // being silently marked 'completed' (see sendEmail above).
    if (!result.success) {
      throw new Error(
        `Template email delivery failed: ${result.error ?? 'unknown error'}`,
      );
    }

    return {
      success: result.success,
      messageId: result.messageId,
    };
  }

  private async sendBulkEmail(data: SendBulkEmailData): Promise<{
    sent: number;
    failed: number;
  }> {
    const result = await this.emailService.sendBulkEmail(
      data.recipients,
      data.subject,
      data.html,
      data.tenantId,
    );

    // If every recipient failed (e.g. the provider is fully down), throw so the
    // durable job retries instead of being marked 'completed'. A partial batch
    // returns its counts (re-running would re-send to already-delivered ones).
    if (result.sent === 0 && result.failed > 0) {
      throw new Error(
        `Bulk email delivery failed for all ${result.failed} recipient(s)`,
      );
    }

    return result;
  }
}
