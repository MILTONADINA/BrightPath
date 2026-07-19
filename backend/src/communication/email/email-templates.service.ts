import { Injectable } from '@nestjs/common';
import { EmailSenderService } from './email-sender.service';
import { EmailResult } from './email.service';

@Injectable()
export class EmailTemplatesService {
  constructor(private readonly sender: EmailSenderService) {}

  async sendTemplateEmail(
    to: string | string[],
    template: string,
    context: Record<string, unknown>,
    subject: string,
    tenantId?: string,
  ): Promise<EmailResult> {
    const html = this.renderTemplate(template, context);
    const result = await this.sender.sendEmail({ to, subject, html });

    if (tenantId) {
      const recipientCount = Array.isArray(to) ? to.length : 1;
      await this.sender.logEmail(
        tenantId,
        subject,
        recipientCount,
        result.success ? recipientCount : 0,
        result.success ? 0 : recipientCount,
      );
    }

    return result;
  }

  renderTemplate(template: string, context: Record<string, unknown>): string {
    let html = this.getTemplateContent(template);

    for (const [key, value] of Object.entries(context)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      const rendered = this.renderValue(key, value);
      // Use a replacer fn so `$`-sequences in the value are inserted literally.
      html = html.replace(regex, () => rendered);
    }

    // Strip any placeholder the context did not supply so a literal
    // "{{content}}" (or similar) never ships in a real email body.
    html = html.replace(/{{\s*[\w.]+\s*}}/g, '');

    return html;
  }

  /** Convert a context value to a safe, HTML-escaped string for substitution. */
  private renderValue(key: string, value: unknown): string {
    const isPrimitive =
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean';
    if (!isPrimitive) return '';

    const raw = String(value);
    // URL-bearing placeholders must be safe https links before embedding.
    if (/url$/i.test(key) && !this.isSafeHttpsUrl(raw)) return '';
    return this.escapeHtml(raw);
  }

  private isSafeHttpsUrl(value: string): boolean {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private getTemplateContent(template: string): string {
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
      notification: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #1e40af;">{{title}}</h1>
          <p>{{message}}</p>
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
}
