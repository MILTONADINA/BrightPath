import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import type { ApplicationRow } from './recruitment-application-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * features/feature-32-recruitment.md (PROVISIONAL): the live grant of the
 * record's school and the session's second factor, read inside the writing (or
 * replaying) transaction after the school's grant lock, so a grant that ends
 * while the request waits is seen. The request's snapshot is not proof.
 */
export async function recruitmentGrantHeldNow(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  organizationId: string,
  capability: RecruitmentCapability,
): Promise<boolean> {
  await lockSchoolGrants(tx, actor.tenantId, organizationId);
  const assurance = await loadSessionAssurance(
    tx,
    actor.userId,
    actor.sessionId ?? null,
  );
  return (
    !actor.impersonated &&
    (await holdsCapability(
      actor.tenantId,
      organizationId,
      capability,
      actor.userId,
      new Date(),
      tx,
      assurance.elevation !== null,
    ))
  );
}

/** A refusal here wrote nothing. */
export async function assertRecruitmentGrantNow(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  organizationId: string,
  capability: RecruitmentCapability,
): Promise<void> {
  if (!(await recruitmentGrantHeldNow(tx, actor, organizationId, capability))) {
    throw refused('Recruitment capability is not granted');
  }
}

/** The person who wrote, entered or scored a record never settles it. */
export function refuseOwnRecord(isOwn: boolean): void {
  if (isOwn) throw refused('RECRUITMENT_SECOND_PERSON_REQUIRED');
}

/** The publisher neither drafted nor edited the requisition. */
export async function refuseOwnRequisition(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  requisitionId: string,
): Promise<void> {
  const authored = await tx.recruitment_operation_intents.findFirst({
    where: {
      tenant_id: actor.tenantId,
      requisition_id: requisitionId,
      actor_user_id: actor.userId,
      operation: { in: ['requisition.create', 'requisition.edit'] },
    },
    select: { requisition_id: true },
  });
  refuseOwnRecord(authored !== null);
}

/** A decision is not by who entered or scored the application, nor the applicant. */
export async function refuseOwnCase(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  application: ApplicationRow,
): Promise<void> {
  const [scored, own] = await Promise.all([
    tx.recruitment_assessments.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: application.id,
        interviewer_user_id: actor.userId,
      },
      select: { id: true },
    }),
    tx.profiles.findFirst({
      where: { id: actor.userId, tenant_id: actor.tenantId },
      select: { email: true },
    }),
  ]);
  const applicant = (application.fields as Record<string, unknown> | null)
    ?.contact_email;
  refuseOwnRecord(
    application.submitted_by_user_id === actor.userId ||
      scored !== null ||
      (typeof applicant === 'string' &&
        !!own?.email &&
        applicant.trim().toLowerCase() === own.email.toLowerCase()),
  );
}

const refused = (message: string) =>
  Object.assign(new ForbiddenException(message), { provenNoEffect: true });
