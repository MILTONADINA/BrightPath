import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface SmsRecipient {
  phone: string;
  name?: string;
}

@Injectable()
export class SmsRecipientsService {
  constructor(private prisma: PrismaService) {}

  async getAllParentPhones(tenantId: string): Promise<SmsRecipient[]> {
    const guardians = await this.prisma.guardians.findMany({
      where: { tenant_id: tenantId, sms_opt_in: true },
      select: { phone_primary: true, first_name: true, last_name: true },
      take: 100,
    });

    return guardians.map((g) => ({
      phone: g.phone_primary,
      name: `${g.first_name} ${g.last_name}`,
    }));
  }

  async getClassParentPhones(
    tenantId: string,
    classId: string,
  ): Promise<SmsRecipient[]> {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: classId,
        status: 'active',
      },
      select: { student_id: true },
      take: 1000,
    });

    const studentIds = enrollments.map((e) => e.student_id);
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: { student_id: { in: studentIds } },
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

    return Array.from(new Map(recipients.map((r) => [r.phone, r])).values());
  }

  async getGradeLevelParentPhones(
    tenantId: string,
    gradeLevelId: string,
  ): Promise<SmsRecipient[]> {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        status: 'active',
        grade_level_id: gradeLevelId,
      },
      select: { student_id: true },
      take: 1000,
    });

    const studentIds = enrollments.map((e) => e.student_id);
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: { student_id: { in: studentIds } },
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

    return Array.from(new Map(recipients.map((r) => [r.phone, r])).values());
  }
}
