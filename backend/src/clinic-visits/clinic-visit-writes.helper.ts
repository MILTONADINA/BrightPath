import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
import {
  buildClinicVisitCreateData,
  buildClinicVisitUpdateData,
  upsertClinicVisitById,
} from './clinic-visits.helpers';
import {
  clinicalItemsFromFields,
  createClinicVisitWithItems,
  updateClinicVisitWithItems,
} from './clinic-visit-items.helper';
import {
  clinicVisitContent,
  clinicVisitIntent,
  clinicVisitIntentData,
  findReplayedVisit,
  priorClinicVisitIntent,
  replayedClinicVisitDelete,
  runIntentWrite,
  softDeleteClinicVisitWithIntent,
} from './clinic-visit-intent.helper';
import { clinicVisitResponse } from './clinic-visits-list.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import {
  assertClinicStudentInScope,
  assertConsentPolicy,
  findLiveClinicVisit,
  requireClinicScope,
  resolveMovedVisitSchool,
  withConsentPolicy,
} from './clinic-visit-organization-scope.helper';

/**
 * Write paths of the legacy clinic-visit record (FR-011 intent binding, FR-010
 * school scope). The service delegates here so each file stays within its cap.
 */

export async function createClinicVisitRecord(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateClinicVisitDto,
  userId?: string,
  organizationScope?: ActorOrganizationScope,
) {
  const scope = requireClinicScope(organizationScope);
  const organizationId = await assertClinicStudentInScope(
    prisma,
    tenantId,
    dto.student_id,
    scope,
  );
  // FR-011: the intent id binds this create to one effect. A replay returns
  // the visit it created; a reused intent for another write is refused.
  const intent = clinicVisitIntent({
    tenantId,
    organizationId,
    actorId: requireActorId(userId),
    intentId: dto.intent_id,
    operation: 'create',
    content: clinicVisitContent(dto),
  });
  const replayed = await priorClinicVisitIntent(prisma, tenantId, intent);
  if (replayed) {
    return clinicVisitResponse(
      await findReplayedVisit(prisma, tenantId, replayed.visit_id),
    );
  }
  const data = await withConsentPolicy(
    prisma,
    tenantId,
    organizationId,
    buildClinicVisitCreateData(tenantId, organizationId, dto, userId),
  );
  // R9-22: honour the client-supplied id for idempotent offline replay so a
  // committed-but-response-lost online POST dedupes instead of double-inserting.
  if (dto.id) {
    const existing = await upsertClinicVisitById(
      prisma,
      tenantId,
      organizationId,
      dto.id,
      data,
    );
    if (existing) {
      await runIntentWrite(() =>
        prisma.clinic_visit_intents.create({
          data: clinicVisitIntentData(intent, existing.id),
        }),
      );
      return clinicVisitResponse(existing);
    }
  }
  const row = await runIntentWrite(() =>
    createClinicVisitWithItems(
      prisma,
      tenantId,
      organizationId,
      data,
      clinicalItemsFromFields(dto),
      intent,
    ),
  );
  return clinicVisitResponse(row);
}

export async function updateClinicVisitRecord(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  dto: UpdateClinicVisitDto,
  organizationScope?: ActorOrganizationScope,
  userId?: string,
) {
  const scope = requireClinicScope(organizationScope);
  const existing = await findLiveClinicVisit(prisma, tenantId, id);
  await assertClinicStudentInScope(
    prisma,
    tenantId,
    existing.student_id,
    scope,
  );
  await assertConsentPolicy(prisma, tenantId, existing.organization_id);
  // FR-011: the update is bound to its intent, the visit and the content.
  const intent = clinicVisitIntent({
    tenantId,
    organizationId: existing.organization_id,
    actorId: requireActorId(userId),
    intentId: dto.intent_id,
    operation: 'update',
    content: { visit_id: id, ...clinicVisitContent(dto) },
  });
  const replayed = await priorClinicVisitIntent(prisma, tenantId, intent);
  if (replayed) {
    return clinicVisitResponse(await findReplayedVisit(prisma, tenantId, id));
  }
  // Moving a visit to another learner moves it to that learner's school.
  const movedOrganizationId = await resolveMovedVisitSchool(
    prisma,
    tenantId,
    dto.student_id,
    scope,
  );
  const data: Prisma.clinic_visitsUpdateInput = {
    ...buildClinicVisitUpdateData(dto),
    ...(movedOrganizationId ? { organization_id: movedOrganizationId } : {}),
  };
  // FR-010: the write re-asserts tenant, school, learner and live row.
  const row = await runIntentWrite(() =>
    updateClinicVisitWithItems(
      prisma,
      tenantId,
      id,
      {
        where: {
          id,
          tenant_id: tenantId,
          organization_id: existing.organization_id,
          deleted_at: null,
          restricted_at: null,
          student_id: existing.student_id,
        },
        data,
      },
      clinicalItemsFromFields(dto),
      intent,
    ),
  );
  return clinicVisitResponse(row);
}

export async function removeClinicVisitRecord(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  intentId: string,
  organizationScope?: ActorOrganizationScope,
  userId?: string,
) {
  const scope = requireClinicScope(organizationScope);
  const actorId = requireActorId(userId);
  // FR-011: a replay of a committed delete confirms it without a second write.
  const replayed = await replayedClinicVisitDelete(
    prisma,
    tenantId,
    id,
    intentId,
    actorId,
  );
  if (replayed) return { success: true };
  const existing = await findLiveClinicVisit(prisma, tenantId, id);
  await assertClinicStudentInScope(
    prisma,
    tenantId,
    existing.student_id,
    scope,
  );
  // BDB-5: clinic_visits is a medical record — soft-delete (tenant-scoped),
  // never hard delete. The delete and its ledger row share one transaction.
  const intent = clinicVisitIntent({
    tenantId,
    organizationId: existing.organization_id,
    actorId,
    intentId,
    operation: 'delete',
    content: { visit_id: id },
  });
  await runIntentWrite(() =>
    softDeleteClinicVisitWithIntent(prisma, tenantId, id, intent),
  );
  return { success: true };
}
