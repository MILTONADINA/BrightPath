import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { recruitmentActorOf } from './recruitment-actor.helper';
import { assertRecruitmentGrantNow } from './recruitment-live-grant.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/** The school of the row this person's intent wrote, per kind of write. */
const STORED = {
  policy: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_policy_intents.findFirst({
      where: { ...intentOf(a, i), actor_user_id: a.userId },
      select: { organization_id: true },
    }),
  requisition: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_operation_intents.findFirst({
      where: { ...intentOf(a, i), actor_user_id: a.userId },
      select: { organization_id: true },
    }),
  application: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_application_intents.findFirst({
      where: { ...intentOf(a, i), actor_user_id: a.userId },
      select: { organization_id: true },
    }),
  assessment: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_assessments.findFirst({
      where: { ...intentOf(a, i), interviewer_user_id: a.userId },
      select: { organization_id: true },
    }),
  accommodation: (
    tx: Prisma.TransactionClient,
    a: RequisitionActor,
    i: string,
  ) =>
    tx.recruitment_accommodations.findFirst({
      where: { ...intentOf(a, i), recorded_by_user_id: a.userId },
      select: { organization_id: true },
    }),
  check: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_check_intents.findFirst({
      where: { ...intentOf(a, i), actor_user_id: a.userId },
      select: { organization_id: true },
    }),
  appeal: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_appeals.findFirst({
      where: { ...intentOf(a, i), recorded_by_user_id: a.userId },
      select: { organization_id: true },
    }),
  decision: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_decisions.findFirst({
      where: { ...intentOf(a, i), reviewer_user_id: a.userId },
      select: { organization_id: true },
    }),
  offer: (tx: Prisma.TransactionClient, a: RequisitionActor, i: string) =>
    tx.recruitment_offer_operation_intents.findFirst({
      where: { ...intentOf(a, i), actor_user_id: a.userId },
      select: { organization_id: true },
    }),
};

const intentOf = (actor: RequisitionActor, intentId: string) => ({
  tenant_id: actor.tenantId,
  intent_id: intentId,
});

/**
 * An answer served from the idempotency store skips the service, so it passes
 * the same read here: the intent is the caller's own and the caller still holds
 * the capability, with the second factor, at the school of the record.
 */
export const RecruitmentReplay = (
  capability: RecruitmentCapability,
  kind: keyof typeof STORED,
) =>
  ReplayedThrough(
    async (prisma, tenantId, cached, context?: ExecutionContext) => {
      if (!context) throw new ForbiddenException();
      const req = context.switchToHttp().getRequest<RoleScopedRequest>();
      const actor = recruitmentActorOf(req);
      const intentId = (req.body as { intent_id?: unknown } | undefined)
        ?.intent_id;
      if (actor.tenantId !== tenantId || typeof intentId !== 'string') {
        throw new ForbiddenException();
      }
      await prisma.$transaction(async (tx) => {
        const stored = await STORED[kind](tx, actor, intentId);
        if (
          !stored ||
          !scopeCoversOrganization(actor.scope, stored.organization_id)
        ) {
          throw new ForbiddenException();
        }
        await assertRecruitmentGrantNow(
          tx,
          actor,
          stored.organization_id,
          capability,
        );
      });
      return cached;
    },
  );
