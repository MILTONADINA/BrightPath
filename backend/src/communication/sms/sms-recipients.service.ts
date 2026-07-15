import { Injectable } from '@nestjs/common';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { PrismaService } from '../../prisma/prisma.service';

export interface SmsRecipient {
  phone: string;
  name?: string;
}

@Injectable()
export class SmsRecipientsService {
  constructor(private prisma: PrismaService) {}

  async getAllParentPhones(tenantId: string): Promise<SmsRecipient[]> {
    // An "all parents" broadcast (emergency / fee notice) must reach EVERY
    // opted-in guardian, not an arbitrary page. Cursor-paginate over a stable
    // order (id) so the full eligible set is covered while each query stays
    // bounded for the DB.
    const PAGE = 500;
    const recipients: SmsRecipient[] = [];
    let cursor: string | undefined;

    for (;;) {
      const batch = await this.prisma.guardians.findMany({
        where: { tenant_id: tenantId, sms_opt_in: true },
        select: {
          id: true,
          phone_primary: true,
          first_name: true,
          last_name: true,
        },
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });

      for (const g of batch) {
        recipients.push({
          phone: g.phone_primary,
          name: `${g.first_name} ${g.last_name}`,
        });
      }

      if (batch.length < PAGE) break;
      cursor = batch[batch.length - 1].id;
    }

    return recipients;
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
        status: { in: ENROLLED_STATUSES },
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
        status: { in: ENROLLED_STATUSES },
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
