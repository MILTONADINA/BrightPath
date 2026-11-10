import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertWithinReadBound,
  boundedTake,
} from '../common/bounded-read.helper';
import {
  clinicVisitIntentData,
  type ClinicVisitIntent,
} from './clinic-visit-intent.helper';

/**
 * US-07.1 / FR-001: a clinic visit's diagnosis, treatment and prescription are
 * separate `clinic_visit_items` rows, never columns on the general visit row.
 * Reads are the caller's clinical read capability (see health-profile).
 */
export type ClinicVisitItemKind = 'diagnosis' | 'treatment' | 'prescription';

const CLINIC_VISIT_ITEM_KINDS: readonly ClinicVisitItemKind[] = [
  'diagnosis',
  'treatment',
  'prescription',
];

export type ClinicVisitClinicalFields = Partial<
  Record<ClinicVisitItemKind, string | null>
>;

export interface ClinicVisitItemWrite {
  kind: ClinicVisitItemKind;
  content: string;
}

/**
 * Clinical values present in a write payload. Undefined and null mean "not
 * supplied", so they leave the stored item untouched; clearing an item is not
 * a supported write (medical records are never hard-deleted).
 */
export function clinicalItemsFromFields(
  fields: ClinicVisitClinicalFields,
): ClinicVisitItemWrite[] {
  return CLINIC_VISIT_ITEM_KINDS.flatMap((kind) => {
    const content = fields[kind];
    return typeof content === 'string' ? [{ kind, content }] : [];
  });
}

/**
 * Upserts each item inside the caller's transaction. Every statement is
 * predicated on tenant, leaf school and visit, so a foreign visit id matches
 * no row. A missing item is created; an existing one is replaced.
 */
export async function writeClinicVisitItems(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  visitId: string,
  items: ClinicVisitItemWrite[],
): Promise<void> {
  for (const item of items) {
    const updated = await tx.clinic_visit_items.updateMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        visit_id: visitId,
        kind: item.kind,
      },
      data: { content: item.content, updated_at: new Date() },
    });
    if (updated.count === 0) {
      await tx.clinic_visit_items.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          visit_id: visitId,
          kind: item.kind,
          content: item.content,
        },
      });
    }
  }
}

/** Reads the clinical items of the given visits, tenant-predicated. */
export async function readClinicVisitItems(
  prisma: PrismaService,
  tenantId: string,
  visitIds: string[],
): Promise<Map<string, ClinicVisitClinicalFields>> {
  const byVisit = new Map<string, ClinicVisitClinicalFields>();
  if (visitIds.length === 0) return byVisit;
  // UNIQUE (visit_id, kind) and the kind CHECK cap a visit at one row per kind.
  const bound = visitIds.length * CLINIC_VISIT_ITEM_KINDS.length;
  const rows = assertWithinReadBound(
    await prisma.clinic_visit_items.findMany({
      where: { tenant_id: tenantId, visit_id: { in: visitIds } },
      select: { visit_id: true, kind: true, content: true },
      take: boundedTake(bound),
    }),
    bound,
    'Clinic visit items',
  );
  for (const row of rows) {
    const kind = CLINIC_VISIT_ITEM_KINDS.find((k) => k === row.kind);
    if (!kind) continue;
    const fields = byVisit.get(row.visit_id) ?? {};
    fields[kind] = row.content;
    byVisit.set(row.visit_id, fields);
  }
  return byVisit;
}

/**
 * Creates a visit and its clinical items in one transaction, so a visit never
 * exists without the items the caller sent (or the other way round).
 */
export async function createClinicVisitWithItems(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  data: Prisma.clinic_visitsCreateInput,
  items: ClinicVisitItemWrite[],
  intent: ClinicVisitIntent,
) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.clinic_visits.create({ data });
    await writeClinicVisitItems(tx, tenantId, organizationId, row.id, items);
    await tx.clinic_visit_intents.create({
      data: clinicVisitIntentData(intent, row.id),
    });
    return row;
  });
}

/**
 * Updates a visit and its clinical items in one transaction. The visit write
 * carries the caller's own predicates; the items follow the row's school (a
 * school move cascades to the items via the composite foreign key).
 */
export async function updateClinicVisitWithItems(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  update: Pick<Prisma.clinic_visitsUpdateManyAndReturnArgs, 'where' | 'data'>,
  items: ClinicVisitItemWrite[],
  intent: ClinicVisitIntent,
) {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.clinic_visits.updateManyAndReturn(update);
    if (!row) throw new NotFoundException(`Clinic visit ${id} not found`);
    await writeClinicVisitItems(tx, tenantId, row.organization_id, id, items);
    await tx.clinic_visit_intents.create({
      data: clinicVisitIntentData(intent, id),
    });
    return row;
  });
}
