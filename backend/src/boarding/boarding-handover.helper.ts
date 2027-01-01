import { createHash } from 'crypto';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import type { RecordHandoverDto } from './dto/boarding-handover.dto';
import { heldForLearner } from '../identity/guardian-hold-recipient.helper';
import {
  guardianHeld,
  pickupUnderReview,
} from '../guardians/guardian-review-required';
import { pickupWaiting } from '../identity/guardian-hold-pickup.helper';

function refusal(
  code: string,
  message: string,
  status: 'conflict' | 'unprocessable' = 'conflict',
) {
  const body = { code, message };
  return status === 'conflict'
    ? new ConflictException(body)
    : new UnprocessableEntityException(body);
}

/**
 * Records custody handover of a learner (BP-BOARDING-HANDOVER-001,
 * US-06.7 / FR-007). Authority comes only from a currently active recipient
 * authorization for the same learner; no leave state is required (CTO
 * 2026-11-10: the spec does not state a departed-leave precondition). The leave approval, the guardian link
 * and the departure's free-text recipient do not authorize it. The recipient
 * must be distinct from the actor, the leave approver and the departure
 * recorder (separation of duties). A disputed recipient is refused with
 * DISPUTED. The handover runs under the student row lock with a custody
 * recheck against the digest taken at approval, and writes its audit row in
 * the same transaction.
 */
export async function recordHandover(
  prisma: PrismaService,
  exeatId: string,
  tenantId: string,
  actorId: string,
  input: RecordHandoverDto,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const scopeWhere = boardingRecordOrganizationWhere(scope);
  const handedAt = new Date(input.handed_over_at);
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id: exeatId, tenant_id: tenantId, students },
      select: {
        student_id: true,
        approved_by: true,
        sign_out_by: true,
        custody_fingerprint: true,
      },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    await lockLiveBoardingStudent(tx, request.student_id, tenantId);

    const digest = createHash('sha256')
      .update(
        JSON.stringify([
          exeatId,
          input.recipient_authorization_id,
          handedAt.toISOString(),
          input.evidence_ref,
        ]),
      )
      .digest('hex');
    const replay = await tx.boarding_handovers.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intent_id, ...scopeWhere },
    });
    if (replay) {
      if (replay.exeat_id === exeatId && replay.intent_digest === digest) {
        return replay;
      }
      throw refusal(
        'INTENT_CONFLICT',
        'Intent id was used for another handover',
      );
    }
    const existing = await tx.boarding_handovers.findFirst({
      where: { tenant_id: tenantId, exeat_id: exeatId, ...scopeWhere },
      select: { id: true },
    });
    if (existing) {
      throw refusal('ALREADY_HANDED_OVER', 'Custody handover already recorded');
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

    const auth = await tx.boarding_recipient_authorizations.findFirst({
      where: {
        id: input.recipient_authorization_id,
        tenant_id: tenantId,
        student_id: request.student_id,
        ...scopeWhere,
      },
      select: { id: true, status: true, recipient_user_id: true },
    });
    if (!auth) {
      throw refusal(
        'RECIPIENT_NOT_AUTHORIZED',
        'Recipient has no authority over this learner',
        'unprocessable',
      );
    }
    // Feature 21 P3-34: asked at the moment of the handover.
    const person = auth.recipient_user_id;
    if (!person) {
      if (
        auth.status === 'held' ||
        (await pickupWaiting(tx, tenantId, request.student_id, auth.id))
      ) {
        throw pickupUnderReview();
      }
    } else if (
      auth.status === 'held' ||
      (await heldForLearner(tx, tenantId, request.student_id, {
        guardianId: person,
        userId: person,
      }))
    ) {
      throw guardianHeld();
    }
    if (auth.status === 'disputed') {
      throw refusal(
        'DISPUTED',
        'Recipient authority is disputed; safety procedure applies',
      );
    }
    if (auth.status !== 'active') {
      throw refusal(
        'RECIPIENT_NOT_AUTHORIZED',
        'Recipient is not currently authorized',
        'unprocessable',
      );
    }
    const distinct = [actorId, request.approved_by, request.sign_out_by];
    if (auth.recipient_user_id && distinct.includes(auth.recipient_user_id)) {
      throw refusal(
        'SEPARATION_OF_DUTIES',
        'The recipient cannot be the person who approved, recorded or handed over',
        'unprocessable',
      );
    }

    const student = await tx.students.findFirst({
      where: { id: request.student_id, ...students },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Exeat request not found');
    const row = await tx.boarding_handovers.create({
      data: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
        exeat_id: exeatId,
        student_id: request.student_id,
        recipient_authorization_id: auth.id,
        intent_id: input.intent_id,
        intent_digest: digest,
        handed_over_at: handedAt,
        evidence_ref: input.evidence_ref,
        recorded_by: actorId,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'boarding.handover.record',
        resource_type: 'boarding_handover',
        resource_id: row.id,
        changes: {
          exeat_id: exeatId,
          organization_id: student.organization_id,
        },
        status: 'success',
      },
    });
    return row;
  });
}
