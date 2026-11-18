import { createHash } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

export interface DepartureInput {
  intent_id: string;
  departed_at: string;
  recipient_name: string;
  recipient_relationship: string;
}

/** Digest of the departure payload, bound to the intent id for replay checks. */
function departureDigest(exeatId: string, input: DepartureInput): string {
  const canonical = JSON.stringify([
    exeatId,
    new Date(input.departed_at).toISOString(),
    input.recipient_name,
    input.recipient_relationship,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

function refusal(code: string, message: string) {
  return new ConflictException({ code, message });
}

/** Sentinel outcome: refused after commit so the reconciliation fact persists. */
const OUT_OF_ORDER_AFTER_RETURN = Symbol('DEPARTURE_AFTER_RETURN');

/**
 * Records the actual departure of an approved leave (BP-BOARDING-DEPART-001).
 * Approval alone never marks the learner departed. The departure is its own
 * row, written in the same transaction as the exeat status change, under the
 * student row lock and a custody recheck against the digest taken at approval.
 *
 * Replay: the same intent id and payload return the stored transition; the
 * same intent with a different payload is INTENT_CONFLICT; a new intent for a
 * leave already departed is ALREADY_DEPARTED.
 */
export async function recordDeparture(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorId: string,
  input: DepartureInput,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const digest = departureDigest(id, input);
  const departedAt = new Date(input.departed_at);
  const outcome = await prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: {
        student_id: true,
        status: true,
        approved_at: true,
        custody_fingerprint: true,
      },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    await lockLiveBoardingStudent(tx, request.student_id, tenantId);

    const replay = await tx.boarding_departures.findFirst({
      where: {
        tenant_id: tenantId,
        intent_id: input.intent_id,
        ...boardingRecordOrganizationWhere(scope),
      },
    });
    if (replay) {
      if (replay.exeat_id === id && replay.intent_digest === digest) {
        return replay;
      }
      throw refusal(
        'INTENT_CONFLICT',
        'Intent id was used for another departure',
      );
    }
    if (request.status === 'departed') {
      throw refusal('ALREADY_DEPARTED', 'Learner departure already recorded');
    }
    if (request.status === 'returned') {
      // Spec edge case: a departure recorded after the return is
      // TRANSITION_OUT_OF_ORDER and both observations are retained for human
      // reconciliation (GET /boarding/reconciliation-items). The fact is
      // written here and the refusal is thrown after the commit, so it is
      // not rolled back. A retried refusal with the same intent adds nothing.
      await flagDepartureAfterReturn(
        tx,
        tenantId,
        id,
        actorId,
        input,
        students,
      );
      return OUT_OF_ORDER_AFTER_RETURN;
    }
    if (
      request.status !== 'approved' ||
      !request.approved_at ||
      departedAt < request.approved_at
    ) {
      throw refusal(
        'TRANSITION_OUT_OF_ORDER',
        'Departure requires an approved leave and a time after approval',
      );
    }
    const current = await computeLeaveCustodyFingerprint(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    if (
      !request.custody_fingerprint ||
      current !== request.custody_fingerprint
    ) {
      throw refusal(
        'CUSTODY_CHANGED',
        'Custody changed since approval; fresh review required',
      );
    }
    const student = await tx.students.findFirst({
      where: { id: request.student_id, ...students },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Exeat request not found');

    const transitioned = await tx.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'approved', students },
      data: {
        status: 'departed',
        sign_out_time: departedAt,
        sign_out_by: actorId,
      },
    });
    if (transitioned.count === 0) {
      throw refusal('TRANSITION_OUT_OF_ORDER', 'Leave is no longer approved');
    }
    return tx.boarding_departures.create({
      data: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
        exeat_id: id,
        student_id: request.student_id,
        intent_id: input.intent_id,
        intent_digest: digest,
        departed_at: departedAt,
        recorded_by: actorId,
        recipient_name: input.recipient_name,
        recipient_relationship: input.recipient_relationship,
      },
    });
  });
  if (outcome === OUT_OF_ORDER_AFTER_RETURN) {
    throw refusal(
      'TRANSITION_OUT_OF_ORDER',
      'Departure is after the recorded return; kept for reconciliation',
    );
  }
  return outcome;
}

async function flagDepartureAfterReturn(
  tx: Prisma.TransactionClient,
  tenantId: string,
  exeatId: string,
  actorId: string,
  input: DepartureInput,
  students: Prisma.studentsWhereInput,
) {
  const request = await tx.exeat_requests.findFirst({
    where: { id: exeatId, tenant_id: tenantId, students },
    select: { students: { select: { organization_id: true } } },
  });
  if (!request) throw new NotFoundException('Exeat request not found');
  const organizationId = request.students.organization_id;
  const existing = await tx.boarding_return_discrepancies.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      exeat_id: exeatId,
      kind: 'DEPARTURE_AFTER_RETURN',
      intent_id: input.intent_id,
    },
    select: { id: true },
  });
  if (existing) return;
  await tx.boarding_return_discrepancies.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      exeat_id: exeatId,
      kind: 'DEPARTURE_AFTER_RETURN',
      intent_id: input.intent_id,
      observed_at: new Date(input.departed_at),
      recorded_by: actorId,
    },
  });
}
