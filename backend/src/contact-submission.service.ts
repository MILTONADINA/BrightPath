import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EmailService } from './communication/email/email.service';
import { PrismaService } from './prisma/prisma.service';

export interface ContactSubmission {
  name: string;
  email: string;
  schoolName?: string;
  country?: string;
  subject?: string;
  type?: string;
  message: string;
}

@Injectable()
export class ContactSubmissionService {
  private readonly logger = new Logger(ContactSubmissionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async submit(dto: ContactSubmission): Promise<{ success: true }> {
    const type = dto.type || 'general';
    const subject = this.buildSubject(dto);
    const details = this.buildDetails(dto, type);

    // Historical behavior: "Fire-and-forget email to admin — failure does not
    // affect response." Persist first so that provider/config failures cannot
    // silently erase the inquiry, then acknowledge only verified delivery.
    let rows: Array<{ id: string }>;
    try {
      rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
        INSERT INTO public.support_tickets (subject, description, category)
        VALUES (${subject}, ${details}, ${type})
        RETURNING id
      `;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'unknown persistence error';
      this.logger.error(`Contact inquiry persistence failed: ${message}`);
      throw new InternalServerErrorException({
        code: 'CONTACT_PERSISTENCE_FAILED',
        message: 'Unable to record contact inquiry',
      });
    }
    const inquiryId = rows[0]?.id;
    if (!inquiryId) {
      this.logger.error('Contact inquiry insert returned no id');
      throw new InternalServerErrorException({
        code: 'CONTACT_PERSISTENCE_FAILED',
        message: 'Unable to record contact inquiry',
      });
    }

    let delivery: Awaited<ReturnType<EmailService['sendEmail']>>;
    try {
      delivery = await this.emailService.sendEmail({
        to: 'miltonadina@gmail.com',
        subject,
        text: details,
        replyTo: dto.email,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'unknown delivery error';
      this.logger.error(
        `Contact inquiry ${inquiryId} delivery threw: ${message}`,
      );
      throw new ServiceUnavailableException({
        code: 'CONTACT_NOTIFICATION_FAILED',
        message: 'Contact inquiry recorded, but delivery failed',
      });
    }

    const messageId = delivery.messageId?.trim();
    const providerConfirmed =
      delivery.success &&
      !!messageId &&
      messageId !== 'unknown' &&
      !messageId.startsWith('mock-');
    if (!providerConfirmed) {
      this.logger.error(
        `Contact inquiry ${inquiryId} delivery failed: ${delivery.error || 'unknown provider error'}`,
      );
      throw new ServiceUnavailableException({
        code: 'CONTACT_NOTIFICATION_FAILED',
        message: 'Contact inquiry recorded, but delivery failed',
      });
    }

    this.logger.log(
      `Contact inquiry ${inquiryId} persisted and delivered (${messageId})`,
    );
    return { success: true };
  }

  private buildSubject(dto: ContactSubmission): string {
    const label =
      dto.type === 'demo'
        ? 'Demo Request'
        : dto.type === 'careers'
          ? 'Career Inquiry'
          : 'Contact';
    return `BrightPath ${label}: ${dto.subject || dto.schoolName || dto.name}`;
  }

  private buildDetails(dto: ContactSubmission, type: string): string {
    return `Name: ${dto.name}\nEmail: ${dto.email}\nSchool: ${dto.schoolName || 'N/A'}\nCountry: ${dto.country || 'N/A'}\nType: ${type}\nSubject: ${dto.subject || 'N/A'}\n\nMessage:\n${dto.message}`;
  }
}
