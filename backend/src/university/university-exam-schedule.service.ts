import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { assertScheduleCurrent } from './university-exam-schedule-publish.helper';

/**
 * FR-007 publication of a drafted tertiary timetable slot. Revalidation and the
 * draft-to-published transition run in one serializable transaction, so a
 * reference that changes between check and commit cannot be published. A slot
 * already published returns unchanged (idempotent replay).
 */
@Injectable()
export class UniversityExamScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async publishSlot(context: UniversityAuthorizationContext, slotId: string) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    return this.prisma.$transaction(
      async (tx) => {
        const slot = await tx.university_exam_timetable.findFirst({
          where: { id: slotId, tenant_id: tenantId },
        });
        if (!slot) {
          throw new NotFoundException(
            'Exam timetable slot not found for tenant',
          );
        }
        if (slot.published_at) return slot;

        await assertScheduleCurrent(tx, tenantId, slot);
        const result = await tx.university_exam_timetable.updateMany({
          where: { id: slotId, tenant_id: tenantId, published_at: null },
          data: { published_at: new Date(), published_by: userId },
        });
        if (result.count !== 1) {
          throw new ConflictException('Slot was published concurrently');
        }
        return tx.university_exam_timetable.findFirst({
          where: { id: slotId, tenant_id: tenantId },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
