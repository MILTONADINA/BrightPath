import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
    return this.resolveGuardianPhones({
      deleted_at: null,
      tenant_id: tenantId,
      class_section_id: classId,
      status: { in: ENROLLED_STATUSES },
    });
  }

  async getGradeLevelParentPhones(
    tenantId: string,
    gradeLevelId: string,
  ): Promise<SmsRecipient[]> {
    return this.resolveGuardianPhones({
      deleted_at: null,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      grade_level_id: gradeLevelId,
    });
  }

  /**
   * Resolve EVERY opted-in guardian phone for the enrolled students matched by
   * `where`, so a class/grade bulk SMS reaches the whole cohort. The old
   * take:1000 (students) + take:500 (guardians) caps silently dropped recipients
   * past the cap from ACTUAL delivery (each recipient = one billable send). Both
   * levels are cursor-paginated over a stable id order (mirrors getAllParentPhones);
   * every page stays bounded so there is no unbounded scan.
   */
  private async resolveGuardianPhones(
    where: Prisma.student_enrollmentsWhereInput,
  ): Promise<SmsRecipient[]> {
    const PAGE = 500;
    const studentIds: string[] = [];
    let sCursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.student_enrollments.findMany({
        where,
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(sCursor ? { skip: 1, cursor: { id: sCursor } } : {}),
      });
      if (!batch.length) break;
      for (const e of batch) studentIds.push(e.student_id);
      if (batch.length < PAGE) break;
      sCursor = batch[batch.length - 1].id;
    }
    if (!studentIds.length) return [];

    const recipients: SmsRecipient[] = [];
    let gCursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.student_guardians.findMany({
        where: { student_id: { in: studentIds } },
        select: {
          id: true,
          guardians: {
            select: {
              phone_primary: true,
              first_name: true,
              last_name: true,
              sms_opt_in: true,
            },
          },
        },
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(gCursor ? { skip: 1, cursor: { id: gCursor } } : {}),
      });
      if (!batch.length) break;
      for (const sg of batch) {
        if (sg.guardians && sg.guardians.sms_opt_in) {
          recipients.push({
            phone: sg.guardians.phone_primary,
            name: `${sg.guardians.first_name} ${sg.guardians.last_name}`,
          });
        }
      }
      if (batch.length < PAGE) break;
      gCursor = batch[batch.length - 1].id;
    }

    return Array.from(new Map(recipients.map((r) => [r.phone, r])).values());
  }
}
