import { createHash } from 'crypto';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import type { CreateRecipientAuthorizationDto } from './dto/boarding-handover.dto';
import { PICKUP_REVIEW_SENTENCE } from '../guardians/guardian-review-required';

function digestOf(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

export function refusal(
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
 * Grants a named recipient explicit authority to take a learner's custody
 * (BP-BOARDING-HANDOVER-001). The grant is an audited row written in the same
 * transaction as the student row lock. Replay with the same intent and
 * payload returns the stored grant; the same intent with another payload is
 * INTENT_CONFLICT.
 */
export async function createRecipientAuthorization(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  input: CreateRecipientAuthorizationDto,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const student = await prisma.students.findFirst({
    where: { id: input.student_id, ...boardingStudentWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Learner not found');

  const recipientUserId = input.recipient_user_id ?? null;
  const digest = digestOf([
    input.student_id,
    input.recipient_name,
    input.recipient_relationship,
    recipientUserId,
  ]);
  return prisma.$transaction(async (tx) => {
    await lockLiveBoardingStudent(tx, student.id, tenantId);
    const replay = await tx.boarding_recipient_authorizations.findFirst({
      where: {
        tenant_id: tenantId,
        intent_id: input.intent_id,
        ...boardingRecordOrganizationWhere(scope),
      },
    });
    if (replay) {
      if (replay.intent_digest === digest) return staffView(replay);
      throw refusal(
        'INTENT_CONFLICT',
        'Intent id was used for another recipient authorization',
      );
    }
    const row = await tx.boarding_recipient_authorizations.create({
      data: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
        student_id: student.id,
        recipient_name: input.recipient_name,
        recipient_relationship: input.recipient_relationship,
        recipient_user_id: recipientUserId,
        intent_id: input.intent_id,
        intent_digest: digest,
        authorized_by: actorId,
        status: 'active',
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'boarding.recipient_authorization.create',
        resource_type: 'boarding_recipient_authorization',
        resource_id: row.id,
        changes: {
          student_id: student.id,
          organization_id: student.organization_id,
        },
        status: 'success',
      },
    });
    return staffView(row);
  });
}

/** The database may have suspended it: say why, naming nobody. */
const staffView = <T extends { status: string }>(row: T) =>
  row.status === 'held'
    ? { ...row, suspended_reason: PICKUP_REVIEW_SENTENCE }
    : row;
