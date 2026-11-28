import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): one legacy clinic-visit write
 * (create, update or delete) is bound to its client intent id and to an effect
 * digest over the operation, actor, school, intent and content. The ledger row is
 * written in the same transaction as the visit write.
 */
export type ClinicVisitOperation = 'create' | 'update' | 'delete';

type Scalar = string | number | boolean | null;

export interface ClinicVisitIntent {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  operation: ClinicVisitOperation;
  digest: string;
}

const CONFLICT_MESSAGE =
  'This intent id was used for a different clinic visit write';

/** Builds the intent binding and its effect digest for one write. */
export function clinicVisitIntent(input: {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  operation: ClinicVisitOperation;
  content: Record<string, Scalar>;
}): ClinicVisitIntent {
  const digest = effectDigest(
    `clinic-visit.${input.operation}`,
    {
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      actorId: input.actorId,
      intentId: input.intentId,
    },
    input.content,
  );
  return {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    actorId: input.actorId,
    intentId: input.intentId,
    operation: input.operation,
    digest,
  };
}

/**
 * Every clinic-visit field a write may carry, as digest scalars. Undefined is
 * recorded as null so an omitted field and an explicit null digest identically.
 */
export function clinicVisitContent(fields: {
  id?: string;
  student_id?: string;
  complaint?: string;
  status?: string;
  visit_date?: string;
  visit_time?: string;
  diagnosis?: string;
  treatment?: string;
  prescription?: string;
  temperature?: number;
  blood_pressure?: string;
  weight?: number;
  referred_to?: string;
  return_to_class?: boolean;
  notes?: string;
}): Record<string, Scalar> {
  return {
    client_id: fields.id ?? null,
    student_id: fields.student_id ?? null,
    complaint: fields.complaint ?? null,
    status: fields.status ?? null,
    visit_date: fields.visit_date ?? null,
    visit_time: fields.visit_time ?? null,
    diagnosis: fields.diagnosis ?? null,
    treatment: fields.treatment ?? null,
    prescription: fields.prescription ?? null,
    temperature: fields.temperature ?? null,
    blood_pressure: fields.blood_pressure ?? null,
    weight: fields.weight ?? null,
    referred_to: fields.referred_to ?? null,
    return_to_class: fields.return_to_class ?? null,
    notes: fields.notes ?? null,
  };
}

/** Ledger row for one write, bound to the visit it changed. */
export function clinicVisitIntentData(
  intent: ClinicVisitIntent,
  visitId: string,
): Prisma.clinic_visit_intentsUncheckedCreateInput {
  return {
    tenant_id: intent.tenantId,
    organization_id: intent.organizationId,
    visit_id: visitId,
    operation: intent.operation,
    actor_id: intent.actorId,
    intent_id: intent.intentId,
    effect_digest: intent.digest,
  };
}

/** A prior ledger row matches only the same operation and the same digest. */
function assertSameIntent(
  prior: { operation: string; effect_digest: string },
  intent: ClinicVisitIntent,
): void {
  if (
    prior.operation !== intent.operation ||
    prior.effect_digest !== intent.digest
  ) {
    throw new ConflictException(CONFLICT_MESSAGE);
  }
}

/**
 * The prior ledger row for this intent in the tenant. Null when the intent is
 * new. A prior row whose operation or digest differs is a reused intent: refused
 * with a generic conflict that reveals neither the visit nor its content.
 */
export async function priorClinicVisitIntent(
  prisma: PrismaService,
  tenantId: string,
  intent: ClinicVisitIntent,
) {
  const prior = await prisma.clinic_visit_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intent.intentId },
  });
  if (!prior) return null;
  assertSameIntent(prior, intent);
  return prior;
}

/**
 * Replay of a committed delete. A delete is confirmed without a second write
 * only when the same intent, actor and school recorded this exact delete of this
 * visit. The school and actor come from the ledger row, so a live recheck of
 * the visit is not needed for a row already soft-deleted.
 */
export async function replayedClinicVisitDelete(
  prisma: PrismaService,
  tenantId: string,
  visitId: string,
  intentId: string,
  actorId: string,
): Promise<boolean> {
  const prior = await prisma.clinic_visit_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  if (!prior) return false;
  if (prior.visit_id !== visitId) throw new ConflictException(CONFLICT_MESSAGE);
  assertSameIntent(
    prior,
    clinicVisitIntent({
      tenantId,
      organizationId: prior.organization_id,
      actorId,
      intentId,
      operation: 'delete',
      content: { visit_id: visitId },
    }),
  );
  return true;
}

/** The visit a replayed intent created or changed, in the caller's tenant. */
export async function findReplayedVisit(
  prisma: PrismaService,
  tenantId: string,
  visitId: string,
) {
  const row = await prisma.clinic_visits.findFirst({
    where: { id: visitId, tenant_id: tenantId, restricted_at: null },
  });
  if (!row) throw new NotFoundException('Clinic visit not found');
  return row;
}

/**
 * Maps a lost race on the tenant+intent key to the same conflict as a reused
 * intent. Any other error propagates unchanged.
 */
export async function runIntentWrite<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new ConflictException(CONFLICT_MESSAGE);
    }
    throw err;
  }
}

/**
 * Soft-deletes a visit and writes its delete ledger row in one transaction. The
 * predicates are tenant, the visit's leaf school, live row and the visit id.
 */
export async function softDeleteClinicVisitWithIntent(
  prisma: PrismaService,
  tenantId: string,
  visitId: string,
  intent: ClinicVisitIntent,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const removed = await tx.clinic_visits.updateMany({
      where: {
        id: visitId,
        tenant_id: tenantId,
        organization_id: intent.organizationId,
        deleted_at: null,
        restricted_at: null,
      },
      data: { deleted_at: new Date() },
    });
    // The visit was deleted, moved or erasure-restricted after the live
    // lookup: answer exactly like an absent visit and write no ledger row.
    if (removed.count === 0) {
      throw new NotFoundException(`Clinic visit ${visitId} not found`);
    }
    await tx.clinic_visit_intents.create({
      data: clinicVisitIntentData(intent, visitId),
    });
  });
}
