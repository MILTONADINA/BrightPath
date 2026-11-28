import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { ClinicVisitClinicalFields } from './clinic-visit-items.helper';
import {
  auditClinicalFact,
  CLINICAL_PAGE_MAX,
  CLINICAL_RELEASE_OPERATION,
  clinicalAuthorityMissing,
  clinicalNotFound,
  clinicalPurposeMissing,
  requireReadProjection,
  resolveClinicalLearner,
  toClinicalEncounterDto,
  type ClinicalReadContext,
  type ClinicalReadPurposePort,
  type ClinicalReadResource,
} from './clinical.helper';
import { ClinicalProjection } from './dto/clinical.dto';
import {
  ClinicalDetailEncounterDto,
  ClinicalDetailMedicationOrderDto,
  type ClinicalDetailEncounterVersionDto,
  type ClinicalDetailReadQueryDto,
} from './dto/clinical-detail.dto';

/**
 * Feature 07 (BPA-CLINICAL) detail reads: GET /clinical/encounters/{id} and
 * GET /clinical/medication-orders/{id}. Behaviour comes only from
 * features/feature-07-clinical.md (FR-002, FR-010, FR-012, US-07.2, US-07.4,
 * Data Ownership "Read scope" / "Cross-scope access").
 *
 * Order of checks: no purpose is refused (403) before any domain read; then
 * the row is located under tenant plus the actor's school scope; the learner
 * is resolved to its canonical leaf; the purpose grant decides the
 * projection; the content read, the history and the read audit fact share one
 * transaction predicated on tenant, the learner's leaf, the learner and the
 * resource id. Unknown id, another tenant, another school, a soft-deleted
 * row or learner answer one identical 404 (INV-AUTHZ-025).
 */

/** Release-profile operation names (FR-009): neither is admitted today. */
export const CLINICAL_DETAIL_RELEASE_OPERATION = {
  ENCOUNTER_READ: CLINICAL_RELEASE_OPERATION.ENCOUNTER_READ,
  MEDICATION_ORDER_READ: CLINICAL_RELEASE_OPERATION.MEDICATION_ORDER_READ,
} as const;

/** At most this many encounter versions are returned in one detail read. */
export const CLINICAL_VERSION_HISTORY_MAX = CLINICAL_PAGE_MAX;

const ITEM_KINDS = ['diagnosis', 'treatment', 'prescription'] as const;

/**
 * The locate predicate. A school-scoped actor reads only inside the schools
 * it holds; a tenant-wide actor is located by tenant and then bound to the
 * row's exact leaf (and, for content, downgraded to the general projection).
 */
function scopePredicate(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

interface LocatedResource {
  id: string;
  organization_id: string;
  learner_id: string;
}

/**
 * Shared gate: purpose present, scope present, learner resolved to the same
 * leaf as the resource, purpose granted. Returns the bound leaf and the
 * projection (clinical only for a school scope naming the learner's leaf).
 */
async function authorizeDetail(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  located: LocatedResource | null,
  resource: ClinicalReadResource,
  purpose: string,
) {
  if (!located) throw clinicalNotFound();
  const learner = await resolveClinicalLearner(
    prisma,
    ctx.tenantId,
    located.learner_id,
    ctx.scope,
  );
  if (learner.organizationId !== located.organization_id) {
    throw clinicalNotFound();
  }
  const granted = await requireReadProjection(
    purposes,
    { tenantId: ctx.tenantId, actorId: ctx.actorId, ...learner },
    resource,
    purpose,
  );
  // Data Ownership: no tenant-wide scope ever reads clinical content.
  const leafScoped =
    ctx.scope !== undefined &&
    !ctx.scope.tenantWide &&
    ctx.scope.organizationIds.includes(learner.organizationId);
  return {
    learner,
    projection: leafScoped ? granted : ClinicalProjection.GENERAL,
  };
}

/** Refuses an absent purpose or scope before any domain read. */
function requirePurposeAndScope(
  ctx: ClinicalReadContext,
  query: ClinicalDetailReadQueryDto,
): { purpose: string; scope: ActorOrganizationScope } {
  if (!query.purpose) throw clinicalPurposeMissing();
  if (!ctx.scope) throw clinicalAuthorityMissing();
  return { purpose: query.purpose, scope: ctx.scope };
}

// ---------------------------------------------------------------------------
// Encounter detail (FR-002 / US-07.2).
// ---------------------------------------------------------------------------

async function readEncounterItems(
  tx: Pick<Prisma.TransactionClient, 'clinic_visit_items'>,
  tenantId: string,
  organizationId: string,
  visitId: string,
): Promise<ClinicVisitClinicalFields> {
  const rows = await tx.clinic_visit_items.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      visit_id: visitId,
      kind: { in: [...ITEM_KINDS] },
    },
    select: { kind: true, content: true },
    // (visit_id, kind) is unique: at most one row per kind.
    take: ITEM_KINDS.length,
  });
  const fields: ClinicVisitClinicalFields = {};
  for (const row of rows) {
    const kind = ITEM_KINDS.find((k) => k === row.kind);
    if (kind) fields[kind] = row.content;
  }
  return fields;
}

async function readEncounterVersions(
  tx: Pick<Prisma.TransactionClient, 'clinic_visit_versions'>,
  tenantId: string,
  organizationId: string,
  visitId: string,
): Promise<{
  versions: ClinicalDetailEncounterVersionDto[];
  truncated: boolean;
}> {
  const rows = await tx.clinic_visit_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      visit_id: visitId,
    },
    orderBy: [{ version_no: 'asc' }],
    take: CLINICAL_VERSION_HISTORY_MAX + 1,
    select: {
      version_no: true,
      base_version_no: true,
      actor_id: true,
      reason: true,
      created_at: true,
    },
  });
  const page = rows.slice(0, CLINICAL_VERSION_HISTORY_MAX);
  return {
    versions: page.map((v) => ({
      version_no: v.version_no,
      base_version_no: v.base_version_no ?? null,
      recorded_by: v.actor_id,
      recorded_at: v.created_at.toISOString(),
      reason: v.reason,
    })),
    truncated: rows.length > CLINICAL_VERSION_HISTORY_MAX,
  };
}

/**
 * GET /clinical/encounters/{id}: one encounter identity. The general
 * projection carries identity, version and disposition only: no complaint,
 * diagnosis, treatment, prescription, vitals, referral, notes or history
 * (correction reasons are clinician free text). The clinical projection adds
 * the content and the attributable history in immutable order.
 */
export async function readClinicalEncounterDetail(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  encounterId: string,
  query: ClinicalDetailReadQueryDto,
): Promise<ClinicalDetailEncounterDto> {
  const { purpose, scope } = requirePurposeAndScope(ctx, query);
  const located = await prisma.clinic_visits.findFirst({
    where: {
      id: encounterId,
      tenant_id: ctx.tenantId,
      deleted_at: null,
      restricted_at: null,
      ...scopePredicate(scope),
    },
    select: { id: true, organization_id: true, student_id: true },
  });
  const { learner, projection } = await authorizeDetail(
    prisma,
    purposes,
    ctx,
    located
      ? {
          id: located.id,
          organization_id: located.organization_id,
          learner_id: located.student_id,
        }
      : null,
    'encounter',
    purpose,
  );
  return prisma.$transaction(async (tx) => {
    const row = await tx.clinic_visits.findFirst({
      where: {
        id: encounterId,
        tenant_id: ctx.tenantId,
        organization_id: learner.organizationId,
        student_id: learner.learnerId,
        deleted_at: null,
        restricted_at: null,
      },
    });
    if (!row) throw clinicalNotFound();
    const clinical = projection === ClinicalProjection.CLINICAL;
    const items = clinical
      ? await readEncounterItems(
          tx,
          ctx.tenantId,
          learner.organizationId,
          row.id,
        )
      : {};
    const history = clinical
      ? await readEncounterVersions(
          tx,
          ctx.tenantId,
          learner.organizationId,
          row.id,
        )
      : null;
    await auditClinicalFact(tx, {
      tenantId: ctx.tenantId,
      organizationId: learner.organizationId,
      actorId: ctx.actorId,
      action: 'READ',
      resourceType: 'ClinicalEncounter',
      resourceId: row.id,
      changes: {
        operation: 'clinical-encounter.read',
        projection,
        purpose,
        version_no: row.version_no,
        version_count: history?.versions.length ?? null,
      },
    });
    return {
      ...toClinicalEncounterDto(row, projection, items),
      student_id: row.student_id,
      versions: history?.versions ?? null,
      versions_truncated: history?.truncated ?? false,
    };
  });
}

// ---------------------------------------------------------------------------
// Medication order detail (US-07.4: the order version an administration binds to).
// ---------------------------------------------------------------------------

type OrderRow = Prisma.clinical_medication_ordersGetPayload<
  Record<string, never>
>;

/**
 * Order detail. Every reference is copied verbatim from the prescriber's
 * recorded row; nothing is defaulted, and there is no dose field at all.
 */
export function toMedicationOrderDetail(
  row: OrderRow,
  current: { id: string; version_no: number },
  projection: ClinicalProjection,
): ClinicalDetailMedicationOrderDto {
  return {
    schema_version: 1,
    id: row.id,
    order_group_id: row.order_group_id,
    learner_id: row.learner_id,
    version_no: row.version_no,
    prescriber_id: row.prescriber_actor_id,
    created_at: row.created_at.toISOString(),
    current_order_id: current.id,
    current_version_no: current.version_no,
    is_current: current.id === row.id,
    projection,
    clinical:
      projection === ClinicalProjection.CLINICAL
        ? {
            medication_ref: row.medication_ref,
            dose_instruction_ref: row.dose_instruction_ref,
            safety_review_ref: row.safety_review_ref,
          }
        : null,
  };
}

/**
 * GET /clinical/medication-orders/{id}: one order version plus the current
 * version of its group, so an administration binds to the exact current
 * order_version. clinical_medication_orders is append-only (no deleted_at
 * column): every version row is immutable.
 */
export async function readClinicalMedicationOrderDetail(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  orderId: string,
  query: ClinicalDetailReadQueryDto,
): Promise<ClinicalDetailMedicationOrderDto> {
  const { purpose, scope } = requirePurposeAndScope(ctx, query);
  const located = await prisma.clinical_medication_orders.findFirst({
    where: { id: orderId, tenant_id: ctx.tenantId, ...scopePredicate(scope) },
    select: { id: true, organization_id: true, learner_id: true },
  });
  const { learner, projection } = await authorizeDetail(
    prisma,
    purposes,
    ctx,
    located,
    'medication-order',
    purpose,
  );
  return prisma.$transaction(async (tx) => {
    const row = await tx.clinical_medication_orders.findFirst({
      where: {
        id: orderId,
        tenant_id: ctx.tenantId,
        organization_id: learner.organizationId,
        learner_id: learner.learnerId,
      },
    });
    if (!row) throw clinicalNotFound();
    const current = await tx.clinical_medication_orders.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: learner.organizationId,
        learner_id: learner.learnerId,
        order_group_id: row.order_group_id,
      },
      orderBy: [{ version_no: 'desc' }],
      select: { id: true, version_no: true },
    });
    await auditClinicalFact(tx, {
      tenantId: ctx.tenantId,
      organizationId: learner.organizationId,
      actorId: ctx.actorId,
      action: 'READ',
      resourceType: 'ClinicalMedicationOrder',
      resourceId: row.id,
      changes: {
        operation: 'clinical-medication-order.read',
        projection,
        purpose,
        version_no: row.version_no,
      },
    });
    return toMedicationOrderDetail(
      row,
      current ?? { id: row.id, version_no: row.version_no },
      projection,
    );
  });
}

// ---------------------------------------------------------------------------
// Swagger composites (keep the controller within its line cap).
// ---------------------------------------------------------------------------

const DISABLED_NOTE =
  'Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.';

const detailDocs = (summary: string, type: Type<unknown>, idName: string) =>
  applyDecorators(
    ApiOperation({ summary, description: DISABLED_NOTE }),
    ApiParam({ name: 'id', format: 'uuid', description: idName }),
    ApiOkResponse({ type }),
    ApiBadRequestResponse({ description: 'Invalid id or purpose' }),
    ApiForbiddenResponse({ description: 'No granted clinical read purpose' }),
    ApiNotFoundResponse({
      description:
        'Not found (identical body for unknown id, another tenant, another school or a removed record)',
    }),
  );

export const ClinicalEncounterDetailDocs = () =>
  detailDocs(
    'Read one encounter with its attributable version history (projection by capability)',
    ClinicalDetailEncounterDto,
    'Encounter id',
  );

export const ClinicalMedicationOrderDetailDocs = () =>
  detailDocs(
    'Read one medication order version and the current order_version (projection by capability)',
    ClinicalDetailMedicationOrderDto,
    'Medication order version id',
  );
