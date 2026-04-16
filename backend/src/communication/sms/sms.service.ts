import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

// Africa's Talking SDK would be imported here
// import AfricasTalking from 'africastalking';

interface SmsRecipient {
  phone: string;
  name?: string;
}

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  cost?: string;
  error?: string;
}

// Type definition for Africa's Talking SDK
interface AfricasTalkingClient {
  SMS: {
    send: (options: {
      to: string[];
      message: string;
      from?: string;
    }) => Promise<{ SMSMessageData: { Message: string } }>;
  };
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private africastalking: AfricasTalkingClient | null = null;
  // NOTE: 'broadcast_logs' model must exist in prisma client. If DB table is missing, logSms will catch error.

  constructor(private prisma: PrismaService) {
    // Initialize Africa's Talking if keys are present
    if (
      process.env.AFRICASTALKING_API_KEY &&
      process.env.AFRICASTALKING_USERNAME
    ) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
      const AfricasTalking = require('africastalking');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      this.africastalking = AfricasTalking({
        apiKey: process.env.AFRICASTALKING_API_KEY,
        username: process.env.AFRICASTALKING_USERNAME,
      }) as AfricasTalkingClient;
    }
  }

  async sendSms(
    recipients: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
  ): Promise<SendSmsResult[]> {
    const results: SendSmsResult[] = [];

    for (const recipient of recipients) {
      try {
        if (this.africastalking) {
          // In production, use actual Africa's Talking API
          const sms = this.africastalking.SMS;
          const result = await sms.send({
            to: [recipient.phone],
            message,
            from: senderId || process.env.AFRICASTALKING_SENDER_ID,
          });

          // Map AT result to SendSmsResult
          // Assuming successful send returns details
          results.push({
            success: true,
            messageId: result.SMSMessageData.Message, // Simplification
            cost: 'Real Cost',
          });
        } else {
          // Mock implementation for development
          this.logger.log(
            `[MOCK] Sending SMS to ${recipient.phone}: ${message.substring(0, 50)}...`,
          );

          results.push({
            success: true,
            messageId: `mock-${Date.now()}-${Math.random()}`,
            cost: '0.50 KES',
          });
        }

        // Log to database
        if (tenantId) {
          await this.logSms(tenantId, recipient.phone, message, 'sent');
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Failed to send SMS to ${recipient.phone?.replace(/\d(?=\d{4})/g, '*')}:`, error);
        results.push({
          success: false,
          error: errorMessage,
        });

        if (tenantId) {
          await this.logSms(
            tenantId,
            recipient.phone,
            message,
            'failed',
            errorMessage,
          );
        }
      }
    }

    return results;
  }

  async sendBulkSms(
    recipientType: 'all_parents' | 'class' | 'grade_level' | 'custom',
    message: string,
    tenantId: string,
    filterIds?: string[],
  ): Promise<{ sent: number; failed: number }> {
    let recipients: SmsRecipient[] = [];

    switch (recipientType) {
      case 'all_parents':
        recipients = await this.getAllParentPhones(tenantId);
        break;
      case 'class':
        if (filterIds && filterIds.length > 0) {
          recipients = await this.getClassParentPhones(tenantId, filterIds[0]);
        }
        break;
      case 'grade_level':
        if (filterIds && filterIds.length > 0) {
          recipients = await this.getGradeLevelParentPhones(
            tenantId,
            filterIds[0],
          );
        }
        break;
      case 'custom':
        // Custom list provided
        break;
    }

    const results = await this.sendSms(
      recipients,
      message,
      undefined,
      tenantId,
    );

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    };
  }

  private async getAllParentPhones(tenantId: string): Promise<SmsRecipient[]> {
    const guardians = await this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        sms_opt_in: true,
      },
      select: {
        phone_primary: true,
        first_name: true,
        last_name: true,
      },
      take: 100,
    });

    return guardians.map((g) => ({
      phone: g.phone_primary,
      name: `${g.first_name} ${g.last_name}`,
    }));
  }

  private async getClassParentPhones(
    tenantId: string,
    classId: string,
  ): Promise<SmsRecipient[]> {
    // Get students enrolled in the class via student_enrollments
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        class_section_id: classId,
        status: 'active',
      },
      select: {
        student_id: true,
      },
      take: 1000,
    });

    // Get guardians for these students
    const studentIds = enrollments.map((e) => e.student_id);
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: {
        student_id: { in: studentIds },
      },
      include: {
        guardians: {
          select: {
            phone_primary: true,
            first_name: true,
            last_name: true,
            sms_opt_in: true,
          },
        },
      },
      take: 500,
    });

    const recipients: SmsRecipient[] = [];
    studentGuardians.forEach((sg) => {
      if (sg.guardians && sg.guardians.sms_opt_in) {
        recipients.push({
          phone: sg.guardians.phone_primary,
          name: `${sg.guardians.first_name} ${sg.guardians.last_name}`,
        });
      }
    });

    // Remove duplicates
    return Array.from(new Map(recipients.map((r) => [r.phone, r])).values());
  }

  private async getGradeLevelParentPhones(
    tenantId: string,
    gradeLevelId: string,
  ): Promise<SmsRecipient[]> {
    // Get students enrolled in classes of the given grade level
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        status: 'active',
        grade_level_id: gradeLevelId,
      },
      select: {
        student_id: true,
      },
      take: 1000,
    });

    // Get guardians for these students
    const studentIds = enrollments.map((e) => e.student_id);
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: {
        student_id: { in: studentIds },
      },
      include: {
        guardians: {
          select: {
            phone_primary: true,
            first_name: true,
            last_name: true,
            sms_opt_in: true,
          },
        },
      },
      take: 500,
    });

    const recipients2: SmsRecipient[] = [];
    studentGuardians.forEach((sg) => {
      if (sg.guardians && sg.guardians.sms_opt_in) {
        recipients2.push({
          phone: sg.guardians.phone_primary,
          name: `${sg.guardians.first_name} ${sg.guardians.last_name}`,
        });
      }
    });

    // Remove duplicates
    return Array.from(new Map(recipients2.map((r) => [r.phone, r])).values());
  }

  private async logSms(
    tenantId: string,
    recipient: string,
    message: string,
    status: 'sent' | 'failed',
    _error?: string,
  ) {
    // Log to broadcast_logs table if available
    try {
      const recipientCount = 1;
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: tenantId,
          broadcast_type: 'sms',
          subject: 'SMS Notification',
          content: message,
          recipient_count: recipientCount,
          sent_count: status === 'sent' ? 1 : 0,
          delivered_count: status === 'sent' ? 1 : 0,
          channels: ['sms'],
          initiated_by: '00000000-0000-0000-0000-000000000000', // System
          sent_at: new Date(),
        },
      });
    } catch {
      this.logger.warn(
        `Failed to log SMS to broadcast_logs: ${'unknown error'}`,
      );
    }
  }
}
