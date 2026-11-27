import { createHash } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { PHYSICAL_STATE } from './boarding-physical-state.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

export interface ReturnInput {
  intent_id: string;
  arrived_at: string;
}

const RETURN_OCCUPANCY_LOCATION = 'Boarding house (returned)';

/**
 * Occupancy intent derived from the return intent so the return and any
 * manual observation never share an intent key (FR-008, FR-012).
 */
function returnOccupancyIntentId(tenantId: string, returnIntentId: string) {
  const hex = createHash('sha256')
    .update(`boarding-return-occupancy|${tenantId}|${returnIntentId}`)
    .digest('hex')
    .slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

type Outcome =
  { ok: true; row: unknown } | { ok: false; code: string; message: string };

/**
 * Records a learner's return from an approved, departed leave (BP-BOARDING-
 * RETURN-001). The sign-in time is the observed arrival the house parent
 * supplies, never the expected return time (leave_end) or the server clock.
 * Refusals that must be retained for human reconciliation (a return without
 * a departure, a return before the departure, a second return with a different
 * intent) write a return discrepancy in the same transaction. The refusal is
 * thrown after the commit so the discrepancy is not rolled back.
 */
export async function recordExeatReturnTransition(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorId: string,
  input: ReturnInput,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const arrivedAt = new Date(input.arrived_at);
  const digest = createHash('sha256')
    .update(JSON.stringify([id, arrivedAt.toISOString()]))
    .digest('hex');
  const outcome = await prisma.$transaction(async (tx): Promise<Outcome> => {
    const probe = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: { student_id: true },
    });
    if (!probe) throw new NotFoundException('Exeat request not found');
    await lockLiveBoardingStudent(tx, probe.student_id, tenantId);
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
    if (!request) throw new NotFoundException('Exeat request not found');

    const replayed =
      request.status === 'returned' &&
      request.return_intent_id === input.intent_id &&
      request.return_intent_digest === digest;
    if (replayed) return { ok: true, row: request };

    const student = await tx.students.findFirst({
      where: { id: request.student_id, ...students },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Exeat request not found');
    const flag = async (
      kind: string,
      code: string,
      message: string,
    ): Promise<Outcome> => {
      // A retried refusal under the same intent is one reconciliation item,
      // not a new one per retry (FR-008: duplicate capture collapses).
      const already = await tx.boarding_return_discrepancies.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
          exeat_id: id,
          kind,
          intent_id: input.intent_id,
        },
        select: { id: true },
      });
      if (already) return { ok: false, code, message };
      await tx.boarding_return_discrepancies.create({
        data: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
          exeat_id: id,
          kind,
          intent_id: input.intent_id,
          observed_at: arrivedAt,
          recorded_by: actorId,
        },
      });
      return { ok: false, code, message };
    };

    if (request.status === 'returned') {
      return flag(
        'DUPLICATE_RETURN',
        'ALREADY_RETURNED',
        'A return is already recorded for this leave',
      );
    }
    if (request.status !== 'departed' || !request.sign_out_time) {
      return flag(
        'RETURN_WITHOUT_DEPARTURE',
        'TRANSITION_OUT_OF_ORDER',
        'Return requires a recorded departure',
      );
    }
    if (arrivedAt < request.sign_out_time) {
      return flag(
        'RETURN_BEFORE_DEPARTURE',
        'TRANSITION_OUT_OF_ORDER',
        'Arrival is before the recorded departure',
      );
    }
    const transitioned = await tx.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'departed', students },
      data: {
        status: 'returned',
        sign_in_time: arrivedAt,
        sign_in_by: actorId,
        is_late_return: arrivedAt > request.leave_end,
        return_intent_id: input.intent_id,
        return_intent_digest: digest,
      },
    });
    if (transitioned.count === 0) {
      return {
        ok: false,
        code: 'TRANSITION_OUT_OF_ORDER',
        message: 'Leave is no longer departed',
      };
    }
    // FR-008: the observed return restores the learner's physical occupancy,
    // once. The derived intent is unique per tenant, so a duplicate capture
    // that reaches this point cannot write a second observation.
    await tx.boarding_occupancy_observations.create({
      data: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
        student_id: request.student_id,
        location: RETURN_OCCUPANCY_LOCATION,
        physical_state: PHYSICAL_STATE.PRESENT,
        observed_at: arrivedAt,
        observed_by: actorId,
        uncertain: false,
        intent_id: returnOccupancyIntentId(tenantId, input.intent_id),
        effect_digest: digest,
      },
    });
    return {
      ok: true,
      row: await tx.exeat_requests.findFirst({
        where: { id, tenant_id: tenantId, students },
      }),
    };
  });
  if (!outcome.ok) {
    throw new ConflictException({
      code: outcome.code,
      message: outcome.message,
    });
  }
  return outcome.row;
}
