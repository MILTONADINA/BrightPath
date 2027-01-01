import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import type { DisputeRecipientAuthorizationDto } from './dto/boarding-handover.dto';
import { refusal } from './boarding-recipient-authorization.helper';
import { keepSuspended } from '../identity/guardian-hold-pickup.helper';

/**
 * Disputes a recipient's authority. The authorization moves to 'disputed' and a
 * human safety case is opened in the same transaction, so handover to this
 * recipient is refused (DISPUTED) until people resolve it outside this API.
 */
export async function disputeRecipientAuthorization(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorId: string,
  input: DisputeRecipientAuthorizationDto,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const scopeWhere = boardingRecordOrganizationWhere(scope);
  return prisma.$transaction(async (tx) => {
    const replay = await tx.boarding_handover_disputes.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intent_id, ...scopeWhere },
    });
    if (replay) {
      if (
        replay.recipient_authorization_id === id &&
        replay.reason === input.reason
      ) {
        return replay;
      }
      throw refusal(
        'INTENT_CONFLICT',
        'Intent id was used for another dispute',
      );
    }
    const auth = await tx.boarding_recipient_authorizations.findFirst({
      where: { id, tenant_id: tenantId, ...scopeWhere },
      select: {
        id: true,
        student_id: true,
        organization_id: true,
        status: true,
      },
    });
    if (!auth) throw new NotFoundException('Recipient authorization not found');
    await lockLiveBoardingStudent(tx, auth.student_id, tenantId);
    if (auth.status === 'disputed') {
      throw refusal(
        'ALREADY_DISPUTED',
        'Recipient authority is already disputed',
      );
    }
    // A held one can be disputed too; the lift must then leave it alone.
    if (auth.status !== 'active' && auth.status !== 'held') {
      throw refusal(
        'RECIPIENT_NOT_AUTHORIZED',
        'Recipient is not currently authorized',
        'unprocessable',
      );
    }
    const moved = await tx.boarding_recipient_authorizations.updateMany({
      where: { id, tenant_id: tenantId, status: auth.status, ...scopeWhere },
      data: {
        status: 'disputed',
        disputed_by: actorId,
        disputed_at: new Date(),
      },
    });
    if (moved.count === 0) {
      throw refusal(
        'ALREADY_DISPUTED',
        'Recipient authority is already disputed',
      );
    }
    if (auth.status === 'held') {
      await keepSuspended(tx, tenantId, 'boarding', id);
    }
    const dispute = await tx.boarding_handover_disputes.create({
      data: {
        tenant_id: tenantId,
        organization_id: auth.organization_id,
        student_id: auth.student_id,
        recipient_authorization_id: id,
        intent_id: input.intent_id,
        reason: input.reason,
        opened_by: actorId,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'boarding.recipient_authorization.dispute',
        resource_type: 'boarding_recipient_authorization',
        resource_id: id,
        changes: {
          student_id: auth.student_id,
          organization_id: auth.organization_id,
        },
        status: 'success',
      },
    });
    return dispute;
  });
}
