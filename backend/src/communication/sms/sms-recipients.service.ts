import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { PrismaService } from '../../prisma/prisma.service';
import type { SmsBroadcastIntent } from './sms-broadcast-intent';
import { dropExplicitSmsOptOuts } from './sms-consent.helper';

export interface SmsRecipient {
  phone: string;
  name?: string;
}

@Injectable()
export class SmsRecipientsService {
  constructor(private prisma: PrismaService) {}

  async getAllParentPhones(
    tenantId: string,
    intent: SmsBroadcastIntent = 'routine',
  ): Promise<SmsRecipient[]> {
    // An "all parents" broadcast (emergency / fee notice) must reach EVERY
    // opted-in guardian, not an arbitrary page. Cursor-paginate over a stable
    // order (id) so the full eligible set is covered while each query stays
    // bounded for the DB.
    const PAGE = 500;
    const entries: Array<SmsRecipient & { userId: string | null }> = [];
    let cursor: string | undefined;

    for (;;) {
      const batch = await this.prisma.guardians.findMany({
        // R76: KEYSET (id > cursor) — a guardian hard-deleted mid-run would make
        // a Prisma `cursor` reference return [] and silently drop the TAIL of an
        // emergency all-parents / class SMS audience.
        where: {
          tenant_id: tenantId,
          sms_opt_in: true,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        select: {
          id: true,
          user_id: true,
          phone_primary: true,
          first_name: true,
          last_name: true,
        },
        orderBy: { id: 'asc' },
        take: PAGE,
      });

      for (const g of batch) {
        entries.push({
          phone: g.phone_primary,
          name: `${g.first_name} ${g.last_name}`,
          userId: g.user_id,
        });
      }

      if (batch.length < PAGE) break;
      cursor = batch[batch.length - 1].id;
    }

    return dropExplicitSmsOptOuts(this.prisma, tenantId, entries, intent);
  }

  async getClassParentPhones(
    tenantId: string,
    classId: string,
    intent: SmsBroadcastIntent = 'routine',
  ): Promise<SmsRecipient[]> {
    return this.resolveGuardianPhones(
      tenantId,
      {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: classId,
        status: { in: ENROLLED_STATUSES },
      },
      intent,
    );
  }

  async getGradeLevelParentPhones(
    tenantId: string,
    gradeLevelId: string,
    intent: SmsBroadcastIntent = 'routine',
  ): Promise<SmsRecipient[]> {
    return this.resolveGuardianPhones(
      tenantId,
      {
        deleted_at: null,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
        grade_level_id: gradeLevelId,
      },
      intent,
    );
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
    tenantId: string,
    where: Prisma.student_enrollmentsWhereInput,
    intent: SmsBroadcastIntent,
  ): Promise<SmsRecipient[]> {
    const PAGE = 500;
    const studentIds: string[] = [];
    let sCursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.student_enrollments.findMany({
        // R76: keyset (id > cursor) — deletion-immune, see getAllParentPhones.
        where: sCursor ? { ...where, id: { gt: sCursor } } : where,
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: PAGE,
      });
      if (!batch.length) break;
      for (const e of batch) studentIds.push(e.student_id);
      if (batch.length < PAGE) break;
      sCursor = batch[batch.length - 1].id;
    }
    if (!studentIds.length) return [];

    const entries: Array<SmsRecipient & { userId: string | null }> = [];
    let gCursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.student_guardians.findMany({
        // R76: keyset (id > cursor) — deletion-immune.
        where: {
          tenant_id: tenantId,
          student_id: { in: studentIds },
          guardians: {
            is: { tenant_id: tenantId, sms_opt_in: true },
          },
          ...(gCursor ? { id: { gt: gCursor } } : {}),
        },
        select: {
          id: true,
          guardians: {
            select: {
              user_id: true,
              phone_primary: true,
              first_name: true,
              last_name: true,
              sms_opt_in: true,
            },
          },
        },
        orderBy: { id: 'asc' },
        take: PAGE,
      });
      if (!batch.length) break;
      for (const sg of batch) {
        if (sg.guardians && sg.guardians.sms_opt_in) {
          entries.push({
            phone: sg.guardians.phone_primary,
            name: `${sg.guardians.first_name} ${sg.guardians.last_name}`,
            userId: sg.guardians.user_id,
          });
        }
      }
      if (batch.length < PAGE) break;
      gCursor = batch[batch.length - 1].id;
    }

    const filtered = await dropExplicitSmsOptOuts(
      this.prisma,
      tenantId,
      entries,
      intent,
    );
    return Array.from(new Map(filtered.map((r) => [r.phone, r])).values());
  }
}
