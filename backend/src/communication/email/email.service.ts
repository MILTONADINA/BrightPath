import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service';

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  template?: string;
  context?: Record<string, unknown>;
  from?: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content?: Buffer | string;
    path?: string;
    contentType?: string;
  }>;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;
  private readonly defaultFrom: string;

  constructor(private readonly prisma: PrismaService) {
    this.defaultFrom = process.env.EMAIL_FROM || 'noreply@brightpath.school';
    this.initializeTransporter();
  }

  private initializeTransporter() {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    if (smtpHost && smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      // Verify connection
      this.transporter.verify((error) => {
        if (error) {
          this.logger.error('SMTP connection failed:', error);
        } else {
          this.logger.log('SMTP connection established successfully');
        }
      });
    } else {
      this.logger.warn(
        'SMTP credentials not configured. Email sending will be simulated.',
      );
    }
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    const { to, subject, html, text, from, replyTo, attachments } = options;

    const recipients = Array.isArray(to) ? to : [to];
    const fromAddress = from || this.defaultFrom;

    try {
      if (this.transporter) {
        // Real email sending via SMTP
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const info: { messageId: string } = await this.transporter.sendMail({
          from: fromAddress,
          to: recipients.join(', '),
          subject,
          html,
          text: text || this.stripHtml(html || ''),
          replyTo,
          attachments,
        });

        this.logger.log(`Email sent successfully: ${info.messageId}`);

        return {
          success: true,
          messageId: info.messageId,
        };
      } else {
        // Simulation mode for development
        const mockId = `mock-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.logger.log(
          `[SIMULATED] Email to ${recipients.join(', ')}: ${subject}`,
        );

        return {
          success: true,
          messageId: mockId,
        };
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Email send failed: ${errorMessage}`);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async sendBulkEmail(
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
    tenantId?: string,
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      const result = await this.sendEmail({
        to: recipient.email,
        subject,
        html,
      });

      if (result.success) {
        sent++;
      } else {
        failed++;
      }
    }

    // Log to database
    if (tenantId) {
      await this.logEmail(tenantId, subject, recipients.length, sent, failed);
    }

    return { sent, failed };
  }

  async sendTemplateEmail(
    to: string | string[],
    template: string,
    context: Record<string, unknown>,
    subject: string,
    tenantId?: string,
  ): Promise<EmailResult> {
    // Generate HTML from template and context
    const html = this.renderTemplate(template, context);
    const result = await this.sendEmail({ to, subject, html });

    // Log to database
    if (tenantId) {
      const recipientCount = Array.isArray(to) ? to.length : 1;
      await this.logEmail(
        tenantId,
        subject,
        recipientCount,
        result.success ? recipientCount : 0,
        result.success ? 0 : recipientCount,
      );
    }

    return result;
  }

  private renderTemplate(
    template: string,
    context: Record<string, unknown>,
  ): string {
    // Simple template rendering - replace {{variable}} with context values
    let html = this.getTemplateContent(template);

    for (const [key, value] of Object.entries(context)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      const stringValue =
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
          ? String(value)
          : '';
      html = html.replace(regex, stringValue);
    }

    return html;
  }

  private getTemplateContent(template: string): string {
    // In production, load templates from files or database
    const templates: Record<string, string> = {
      welcome: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #1e40af;">Welcome to BrightPath!</h1>
          <p>Hello {{name}},</p>
          <p>Welcome to {{schoolName}}. Your account has been created successfully.</p>
          <p>You can login at: <a href="{{loginUrl}}">{{loginUrl}}</a></p>
          <br/>
          <p>Best regards,<br/>{{schoolName}} Team</p>
        </div>
      `,
      password_reset: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #1e40af;">Password Reset Request</h1>
          <p>Hello {{name}},</p>
          <p>You requested a password reset. Click the link below to reset your password:</p>
          <p><a href="{{resetUrl}}" style="background: #1e40af; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Reset Password</a></p>
          <p>This link expires in 24 hours.</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
      `,
      fee_reminder: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #1e40af;">Fee Payment Reminder</h1>
          <p>Dear Parent/Guardian,</p>
          <p>This is a reminder that the following fees are due for {{studentName}}:</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr style="background: #f3f4f6;">
              <th style="padding: 10px; text-align: left;">Description</th>
              <th style="padding: 10px; text-align: right;">Amount</th>
            </tr>
            <tr>
              <td style="padding: 10px;">{{feeDescription}}</td>
              <td style="padding: 10px; text-align: right;">{{amount}}</td>
            </tr>
          </table>
          <p>Due Date: {{dueDate}}</p>
          <p>Please make payment through the school portal.</p>
        </div>
      `,
      announcement: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #1e40af;">{{title}}</h1>
          <p>{{content}}</p>
          <br/>
          <p>Best regards,<br/>{{schoolName}} Administration</p>
        </div>
      `,
      default: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          {{content}}
        </div>
      `,
    };

    return templates[template] || templates.default;
  }

  private async logEmail(
    tenantId: string,
    subject: string,
    recipientCount: number,
    sentCount: number,
    failedCount: number,
  ): Promise<void> {
    try {
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: tenantId,
          broadcast_type: 'email',
          subject,
          content: `Email notification`,
          recipient_count: recipientCount,
          sent_count: sentCount,
          delivered_count: sentCount,
          failed_count: failedCount,
          initiated_by: '00000000-0000-0000-0000-000000000000', // System
          sent_at: new Date(),
          channels: ['email'],
        },
      });
    } catch (error) {
      this.logger.warn('Failed to log email to database:', error);
    }
  }

  private stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '').trim();
  }
}
