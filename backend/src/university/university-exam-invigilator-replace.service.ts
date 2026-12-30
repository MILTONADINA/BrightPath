import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { examClockFor } from './university-exam-clock.helper';
import { ReplaceInvigilatorDto } from './dto/university-exam-invigilator-lifecycle.dto';
import {
  assertReplaceable,
  currentStaffAuthorityWhere,
} from './university-exam-invigilator-lifecycle.helper';
import {
  appendInvigilatorTransition,
  casInvigilatorStatus,
} from './university-exam-invigilator-transition.helper';
import { assertSameInvigilatorIntent } from './university-exam-invigilator-replay.helper';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import {
  readReplacement,
  replacementView,
} from './university-exam-invigilator-replace.helper';

/**
 * FR-011 replacement. The old assignment is retired (replaced) and a new one is
 * started for the replacement staff, in one transaction. Replacement needs a
 * configured acknowledgment policy and current staff authority for the new
 * person; otherwise it is refused and the history stays as it was.
 */
@Injectable()
export class UniversityExamInvigilatorReplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecycle: UniversityExamInvigilatorLifecycleService,
  ) {}

  async replace(
    context: UniversityAuthorizationContext,
    invigilatorId: string,
    dto: ReplaceInvigilatorDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay =
      await this.prisma.university_exam_invigilator_transitions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) {
      assertSameInvigilatorIntent(replay, {
        invigilatorId,
        operation: 'replace',
        toStatus: 'replaced',
        actorUserId: userId,
        reason: dto.reason,
        expectedVersion: dto.expected_version,
      });
      const answer = await readReplacement(this.prisma, tenantId, replay);
      if (answer.replacement.staff_id !== dto.replacement_staff_id) {
        throw new ConflictException(
          'intent_id was already used for another transition',
        );
      }
      return answer;
    }

    const row = await this.lifecycle.loadAtVersion(
      tenantId,
      invigilatorId,
      dto.expected_version,
    );
    assertReplaceable(row.lifecycle_status);

    const policy =
      await this.prisma.university_exam_invigilator_policies.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
      });
    if (!policy) {
      throw new ConflictException(
        'Invigilator acknowledgment policy is not configured',
      );
    }

    const now = new Date();
    const staff = await this.prisma.staff.findFirst({
      where: {
        id: dto.replacement_staff_id,
        tenant_id: tenantId,
        ...currentStaffAuthorityWhere(now),
      },
      select: { id: true },
    });
    if (!staff) {
      throw new ConflictException(
        'Replacement staff authority is not current for this tenant',
      );
    }

    const duplicate = await this.prisma.university_exam_invigilators.findFirst({
      where: {
        tenant_id: tenantId,
        tertiary_exam_timetable_id: row.tertiary_exam_timetable_id,
        staff_id: dto.replacement_staff_id,
        lifecycle_status: { notIn: ['replaced', 'cancelled'] },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException(
        'This staff member is already assigned to the slot',
      );
    }

    if (policy.acknowledgment_required) {
      const slotId = row.tertiary_exam_timetable_id;
      const acknowledged = slotId
        ? await this.prisma.university_exam_invigilator_acknowledgments.findFirst(
            {
              where: {
                tenant_id: tenantId,
                tertiary_exam_timetable_id: slotId,
                staff_id: dto.replacement_staff_id,
              },
              select: { id: true },
            },
          )
        : null;
      if (!acknowledged) {
        throw new ConflictException(
          'Replacement invigilator has no acknowledgment under the policy; replacement refused',
        );
      }
    }

    const clock = await examClockFor(this.prisma, tenantId, now);
    return this.prisma
      .$transaction(async (tx) => {
        await casInvigilatorStatus(tx, tenantId, row, 'replaced');
        const transition = await appendInvigilatorTransition(
          tx,
          tenantId,
          row,
          {
            operation: 'replace',
            toStatus: 'replaced',
            reason: dto.reason,
            actorUserId: userId,
            intentId: dto.intent_id,
          },
          clock,
        );
        const replacement = await tx.university_exam_invigilators.create({
          data: {
            tenant_id: tenantId,
            tertiary_exam_timetable_id: row.tertiary_exam_timetable_id,
            staff_id: dto.replacement_staff_id,
            exam_venue_id: row.exam_venue_id,
            lifecycle_status: 'assigned',
            lifecycle_version: 1,
            replaces_invigilator_id: row.id,
          },
        });
        return replacementView(transition, replacement);
      })
      .catch((error: unknown) => {
        if ((error as { code?: unknown })?.code === 'P2002') {
          throw new ConflictException(
            'Replacement was recorded concurrently; re-read the assignment',
          );
        }
        throw error;
      });
  }
}
