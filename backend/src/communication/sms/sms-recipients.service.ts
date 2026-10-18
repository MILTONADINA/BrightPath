import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { PrismaService } from '../../prisma/prisma.service';
import {
  loadAllParentPhones,
  loadScopedGuardianPhones,
  type SmsRecipient,
} from './sms-recipient-materialization.helper';
import type { SmsBroadcastIntent } from './sms-broadcast-intent';

export type { SmsRecipient } from './sms-recipient-materialization.helper';

@Injectable()
export class SmsRecipientsService {
  constructor(private prisma: PrismaService) {}

  async getAllParentPhones(
    tenantId: string,
    intent: SmsBroadcastIntent = 'routine',
  ): Promise<SmsRecipient[]> {
    return loadAllParentPhones(this.prisma, tenantId, intent);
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
   * Resolve all opted-in guardian phones; the helper owns complete paging,
   * consent reconciliation, de-duplication, and the INV-TRUTH-006 ceiling.
   */
  private async resolveGuardianPhones(
    tenantId: string,
    where: Prisma.student_enrollmentsWhereInput,
    intent: SmsBroadcastIntent,
  ): Promise<SmsRecipient[]> {
    return loadScopedGuardianPhones(this.prisma, tenantId, where, intent);
  }
}
