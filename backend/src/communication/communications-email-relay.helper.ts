import { ServiceUnavailableException } from '@nestjs/common';
import { SendEmailDto } from './dto/communications.dto';
import { EmailService } from './email/email.service';

/**
 * Keep the controller's provider response honest: a failed relay must become
 * 503, not the fabricated HTTP 200 success that strands the sender.
 */
export async function relayCommunicationEmail(
  email: EmailService,
  dto: SendEmailDto,
) {
  const result = await email.sendEmail({
    to: dto.to,
    subject: dto.subject,
    html: dto.htmlContent,
    text: dto.textContent,
    cc: dto.cc,
    bcc: dto.bcc,
    replyTo: dto.replyTo,
  });
  if (!result.success) {
    throw new ServiceUnavailableException({
      code: result.error ?? 'EMAIL_NOT_CONFIGURED',
    });
  }
  return { success: true, messageId: result.messageId };
}
