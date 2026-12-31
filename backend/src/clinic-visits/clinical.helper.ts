import { applyDecorators, Injectable, type Type } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideClinicalProjection } from '../common/graph-clinical-policy-helper';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { snapshotOf } from '../clinical-encounters/clinical-encounter-correction.helper';
import type { ClinicVisitClinicalFields } from './clinic-visit-items.helper';
import {
  ClinicalEncounterCreateResultDto,
  ClinicalEncounterDto,
  ClinicalEncounterPageDto,
  ClinicalMedicationOrderListItemDto,
  ClinicalMedicationOrderPageDto,
  ClinicalProjection,
  type ClinicalCreateEncounterDto,
  type ClinicalListQueryDto,
} from './dto/clinical.dto';

/**
 * Feature 07 (BPA-CLINICAL) encounter create and clinical reads: capability
 * names, fail-closed authority ports, scope resolution, keyset paging,
 * projections, the in-transaction audit fact and the typed errors. Behaviour
 * comes only from features/feature-07-clinical.md (FR-001, FR-002, FR-003,
 * FR-009..FR-012, API Requirements).
 */

// ---------------------------------------------------------------------------
// Capabilities (working labels; catalogue_operation_id comes from LB-09).
// ---------------------------------------------------------------------------

export {
  CLINICAL_ENCOUNTER_CAPABILITY,
  CLINICAL_ENCOUNTER_CAPABILITY_GRANTS,
  type ClinicalEncounterCapability,
} from '../common/capabilities/clinical.capabilities';

/** Release-profile operation names (FR-009): none is admitted today. */
export const CLINICAL_RELEASE_OPERATION = {
  FAMILY: 'clinical-encounter-and-reads',
  ENCOUNTER_CREATE: 'clinical-encounter-create',
  ENCOUNTER_LIST: 'clinical-encounter-list',
  MEDICATION_ORDER_LIST: 'clinical-medication-order-list',
  ENCOUNTER_READ: 'clinical-encounter-read',
  MEDICATION_ORDER_READ: 'clinical-medication-order-read',
} as const;

/** Ledger operation for the intent table (VarChar(16)); distinct from legacy 'create'. */
export const ENCOUNTER_CREATE_OPERATION = 'encounter.create';

/** Version 1 of an encounter records its creation; this is a marker, not clinical text. */
export const ENCOUNTER_CREATED_REASON = 'ENCOUNTER_CREATED';

// ---------------------------------------------------------------------------
// Ports (fail closed).
// ---------------------------------------------------------------------------

export const CLINICAL_ENCOUNTER_CREATE_PORT = 'CLINICAL_ENCOUNTER_CREATE_PORT';
export const CLINICAL_READ_PURPOSE_PORT = 'CLINICAL_READ_PURPOSE_PORT';

export interface ClinicalLearnerGrantInput {
  tenantId: string;
  organizationId: string;
  actorId: string;
  learnerId: string;
}

/**
 * Encounter create authority and the learner's consent/assent (LB-07). Both
 * are read server-side at commit from their owners, never from the request.
 */
export interface ClinicalEncounterCreatePort {
  hasEncounterCreateAuthority(
    input: ClinicalLearnerGrantInput,
  ): Promise<boolean>;
  assentForEncounter(input: ClinicalLearnerGrantInput): Promise<boolean>;
}

export type ClinicalReadResource = 'encounter' | 'medication-order';

/** A granted purpose; clinical content only when the content capability is held. */
export interface ClinicalReadGrant {
  clinicalContentRead: boolean;
}

/**
 * Purpose-limited professional audience (Data Ownership "Read scope"). Null
 * means the actor holds no such purpose for this learner's leaf: 403.
 */
export interface ClinicalReadPurposePort {
  readGrant(
    input: ClinicalLearnerGrantInput & {
      resource: ClinicalReadResource;
      purpose: string;
    },
  ): Promise<ClinicalReadGrant | null>;
}

/** Fail closed: no clinical authority or consent source is configured. */
@Injectable()
export class UnconfiguredClinicalEncounterCreate implements ClinicalEncounterCreatePort {
  hasEncounterCreateAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }

  assentForEncounter(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Fail closed: no read purpose is configured, so every read answers 403. */
@Injectable()
export class UnconfiguredClinicalReadPurpose implements ClinicalReadPurposePort {
  readGrant(): Promise<ClinicalReadGrant | null> {
    return Promise.resolve(null);
  }
}

// ---------------------------------------------------------------------------
// Typed errors (FR-012: no diagnosis, medication, free text or learner id).
// ---------------------------------------------------------------------------

export const clinicalNotFound = () =>
  new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Clinical record not found',
  );

export const clinicalAuthorityMissing = () =>
  new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'Clinical encounter authority is required',
  );

export const clinicalPurposeMissing = () =>
  new DomainException(
    ErrorCode.CLINICAL_READ_PURPOSE_MISSING,
    'A granted clinical read purpose is required',
  );

export const clinicalAssentMissing = () =>
  new DomainException(
    ErrorCode.CLINICAL_ASSENT_MISSING,
    'Learner consent/assent is not recorded',
  );

export const clinicalIntentConflict = () =>
  new DomainException(
    ErrorCode.CLINICAL_INTENT_CONFLICT,
    'This intent id was used for a different clinical write',
  );

const clinicalCursorInvalid = () =>
  new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'Invalid cursor');

/** FR-011: a clinical mutation requires an Idempotency-Key header. */
export function requireIdempotencyKey(
  key: string | string[] | undefined,
): string {
  const value = Array.isArray(key) ? key[0] : key;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'Idempotency-Key header is required',
    );
  }
  return value;
}

/** True when a Prisma error is a unique-key violation (lost intent race). */
export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

// ---------------------------------------------------------------------------
// Scope (FR-010).
// ---------------------------------------------------------------------------

export interface ClinicalLearnerScope {
  learnerId: string;
  organizationId: string;
}

/**
 * Resolves the learner's canonical school leaf before any clinical read or
 * write. Unknown learner, another tenant, a soft-deleted learner and a learner
 * outside the actor's school scope answer one identical not-found body
 * (INV-AUTHZ-025). An absent scope is refused.
 */
export async function resolveClinicalLearner(
  prisma: Pick<PrismaService, 'students'>,
  tenantId: string,
  learnerId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<ClinicalLearnerScope> {
  if (!scope) throw clinicalAuthorityMissing();
  const learner = await prisma.students.findFirst({
    where: { id: learnerId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
    throw clinicalNotFound();
  }
  return { learnerId: learner.id, organizationId: learner.organization_id };
}

// ---------------------------------------------------------------------------
// Encounter create: digest, row data and projection.
// ---------------------------------------------------------------------------

/** HH:mm and HH:mm:ss name the same instant of the day. */
export function normalizeVisitTime(value: string | undefined): string | null {
  if (!value) return null;
  return value.length === 5 ? `${value}:00` : value;
}

/**
 * FR-011 effect digest for one encounter create. It binds the operation, the
 * actor, the school leaf, the intent, the learner and every content field
 * (defaults applied), so the same intent with another learner or content is a
 * conflict, while an exact retry is a replay.
 */
export function encounterCreateDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  dto: ClinicalCreateEncounterDto,
): string {
  return effectDigest('clinical-encounter.create', binding, {
    learner_id: learnerId,
    complaint: dto.complaint,
    status: dto.status ?? 'observation',
    visit_date: dto.visit_date,
    visit_time: normalizeVisitTime(dto.visit_time),
    diagnosis: dto.diagnosis ?? null,
    treatment: dto.treatment ?? null,
    prescription: dto.prescription ?? null,
    temperature: dto.temperature ?? null,
    blood_pressure: dto.blood_pressure ?? null,
    weight: dto.weight ?? null,
    referred_to: dto.referred_to ?? null,
    return_to_class: dto.return_to_class ?? true,
    notes: dto.notes ?? null,
  });
}

/**
 * The encounter row. Diagnosis, treatment and prescription are never columns
 * of it: they are restricted clinical items written in the same transaction.
 * Scope, learner and actor are server-derived.
 */
export function encounterCreateData(
  scope: ClinicalLearnerScope & { tenantId: string; actorId: string },
  consentPolicyVersionId: string,
  dto: ClinicalCreateEncounterDto,
): Prisma.clinic_visitsCreateInput {
  const time = normalizeVisitTime(dto.visit_time);
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    student_id: scope.learnerId,
    version_no: 1,
    complaint: dto.complaint,
    status: dto.status ?? 'observation',
    temperature: dto.temperature ?? null,
    blood_pressure: dto.blood_pressure ?? null,
    weight: dto.weight ?? null,
    referred_to: dto.referred_to ?? null,
    return_to_class: dto.return_to_class ?? true,
    attended_by: scope.actorId,
    notes: dto.notes ?? null,
    consent_policy_version_id: consentPolicyVersionId,
    // Prisma write boundary for a @db.Date / @db.Time column (UTC components).
    visit_date: new Date(`${dto.visit_date}T00:00:00Z`),
    ...(time ? { visit_time: new Date(`1970-01-01T${time}Z`) } : {}),
  };
}

type EncounterRow = Prisma.clinic_visitsGetPayload<Record<string, never>>;

/** @db.Date and @db.Time come back as UTC components; render them as such. */
const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const timeOf = (d: Date | null) => (d ? d.toISOString().slice(11, 19) : null);
const numberOf = (v: Prisma.Decimal | null) => (v == null ? null : Number(v));

/** Version snapshot input: the encounter fields under the correction key set. */
export function encounterSnapshotSource(
  row: EncounterRow,
  items: ClinicVisitClinicalFields,
): Record<string, unknown> {
  return {
    visit_date: dayOf(row.visit_date),
    visit_time: timeOf(row.visit_time),
    complaint: row.complaint,
    status: row.status,
    diagnosis: items.diagnosis ?? null,
    treatment: items.treatment ?? null,
    prescription: items.prescription ?? null,
    temperature: numberOf(row.temperature),
    blood_pressure: row.blood_pressure,
    weight: numberOf(row.weight),
    referred_to: row.referred_to,
    return_to_class: row.return_to_class,
    notes: row.notes,
  };
}

/** Version 1 row: the attributable start of the encounter's history. */
export function encounterVersionData(
  grant: { tenantId: string; organizationId: string; actorId: string },
  row: EncounterRow,
  dto: ClinicalCreateEncounterDto,
  digest: string,
  consentPolicyVersionId: string,
): Prisma.clinic_visit_versionsUncheckedCreateInput {
  return {
    tenant_id: grant.tenantId,
    organization_id: grant.organizationId,
    visit_id: row.id,
    version_no: 1,
    base_version_no: null,
    actor_id: grant.actorId,
    reason: ENCOUNTER_CREATED_REASON,
    intent_id: dto.intent_id,
    effect_digest: digest,
    consent_policy_version_id: consentPolicyVersionId,
    content: snapshotOf(
      encounterSnapshotSource(row, {
        diagnosis: dto.diagnosis,
        treatment: dto.treatment,
        prescription: dto.prescription,
      }),
    ) as Prisma.InputJsonObject,
  };
}

/** Intent ledger row binding this create to one encounter (FR-011). */
export function encounterIntentData(
  grant: { tenantId: string; organizationId: string; actorId: string },
  visitId: string,
  intentId: string,
  digest: string,
): Prisma.clinic_visit_intentsUncheckedCreateInput {
  return {
    tenant_id: grant.tenantId,
    organization_id: grant.organizationId,
    visit_id: visitId,
    operation: ENCOUNTER_CREATE_OPERATION,
    actor_id: grant.actorId,
    intent_id: intentId,
    effect_digest: digest,
  };
}

/**
 * EncounterDto v1. The general projection carries identity, version and
 * disposition only: never complaint, diagnosis, treatment, prescription,
 * vitals, referral or notes (FR-001 / FR-002). The clinical projection adds
 * them; an absent value is null ("not recorded"), never "none" (FR-012).
 */
export function toClinicalEncounterDto(
  row: EncounterRow,
  projection: ClinicalProjection,
  items: ClinicVisitClinicalFields = {},
): ClinicalEncounterDto {
  return {
    schema_version: 1,
    id: row.id,
    version_no: row.version_no,
    status: row.status,
    visit_date: dayOf(row.visit_date),
    visit_time: timeOf(row.visit_time),
    return_to_class: row.return_to_class,
    created_at: row.created_at?.toISOString() ?? null,
    updated_at: row.updated_at?.toISOString() ?? null,
    projection,
    clinical:
      projection === ClinicalProjection.CLINICAL
        ? {
            complaint: row.complaint ?? null,
            diagnosis: items.diagnosis ?? row.diagnosis ?? null,
            treatment: items.treatment ?? row.treatment ?? null,
            prescription: items.prescription ?? row.prescription ?? null,
            temperature: numberOf(row.temperature),
            blood_pressure: row.blood_pressure ?? null,
            weight: numberOf(row.weight),
            referred_to: row.referred_to ?? null,
            notes: row.notes ?? null,
          }
        : null,
  };
}

/** Create/replay result: identity only; the clinical content is never echoed. */
export function toEncounterCreateResult(
  row: EncounterRow,
  replayed: boolean,
): ClinicalEncounterCreateResultDto {
  return {
    ...toClinicalEncounterDto(row, ClinicalProjection.GENERAL),
    replayed,
  };
}

// ---------------------------------------------------------------------------
// Audit fact (BP-AUDIT-WRITE-001; FR-012: no clinical content, no learner id).
// ---------------------------------------------------------------------------

export async function auditClinicalFact(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  fact: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    action: 'CREATE' | 'READ';
    resourceType: 'ClinicalEncounter' | 'ClinicalMedicationOrder';
    resourceId?: string;
    changes: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      school_id: fact.organizationId,
      changes: fact.changes,
      status: 'success',
    },
  });
}

// ---------------------------------------------------------------------------
// Keyset paging (default 25, at most 100).
// ---------------------------------------------------------------------------

export const CLINICAL_PAGE_DEFAULT = 25;
export const CLINICAL_PAGE_MAX = 100;

export function clinicalPageLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isInteger(limit)) {
    return CLINICAL_PAGE_DEFAULT;
  }
  return Math.min(Math.max(limit, 1), CLINICAL_PAGE_MAX);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeClinicalCursor(id: string): string {
  return Buffer.from(JSON.stringify({ i: id })).toString('base64url');
}

/**
 * The cursor names the last row's id only. Paging uses Prisma's native cursor,
 * which reads the ordering values of that row in the database at full
 * timestamp precision, so rows sharing a millisecond are neither skipped nor
 * repeated. The tenant/school/learner predicates still bound every result.
 */
export function decodeClinicalCursor(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    );
    const id = (parsed as { i?: unknown } | null)?.i;
    if (typeof id === 'string' && UUID_RE.test(id)) return id;
  } catch {
    // fall through to the typed refusal
  }
  throw clinicalCursorInvalid();
}

function pageArgs(cursorId: string | null) {
  return {
    orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
    ...callerCursorArgs(cursorId),
  };
}

function splitPage<T extends { id: string }>(rows: T[], limit: number) {
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    page,
    next_cursor:
      rows.length > limit && last ? encodeClinicalCursor(last.id) : null,
  };
}

// ---------------------------------------------------------------------------
// Reads.
// ---------------------------------------------------------------------------

export interface ClinicalReadContext {
  tenantId: string;
  actorId: string;
  scope: ActorOrganizationScope | undefined;
}

/**
 * 403 without a granted purpose; otherwise the projection the capability
 * allows. Role rank never reaches here as a grant.
 */
export async function requireReadProjection(
  purposes: ClinicalReadPurposePort,
  grant: ClinicalLearnerGrantInput,
  resource: ClinicalReadResource,
  purpose: string | undefined,
): Promise<ClinicalProjection> {
  if (!purpose) throw clinicalPurposeMissing();
  const granted = await purposes.readGrant({ ...grant, resource, purpose });
  if (!granted) throw clinicalPurposeMissing();
  return decideClinicalProjection(granted.clinicalContentRead === true) ===
    'clinical'
    ? ClinicalProjection.CLINICAL
    : ClinicalProjection.GENERAL;
}

const ITEM_KINDS = ['diagnosis', 'treatment', 'prescription'] as const;

/** Clinical items of the page, predicated on tenant, school leaf and visit. */
async function readScopedItems(
  tx: Pick<Prisma.TransactionClient, 'clinic_visit_items'>,
  tenantId: string,
  organizationId: string,
  visitIds: string[],
): Promise<Map<string, ClinicVisitClinicalFields>> {
  const byVisit = new Map<string, ClinicVisitClinicalFields>();
  if (visitIds.length === 0) return byVisit;
  const rows = await tx.clinic_visit_items.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      visit_id: { in: visitIds },
      kind: { in: [...ITEM_KINDS] },
    },
    select: { visit_id: true, kind: true, content: true },
    // (visit_id, kind) is unique: at most one row per visit and known kind.
    take: visitIds.length * ITEM_KINDS.length,
  });
  for (const row of rows) {
    const kind = ITEM_KINDS.find((k) => k === row.kind);
    if (!kind) continue;
    const fields = byVisit.get(row.visit_id) ?? {};
    fields[kind] = row.content;
    byVisit.set(row.visit_id, fields);
  }
  return byVisit;
}

async function prepareRead(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  query: ClinicalListQueryDto,
  resource: ClinicalReadResource,
) {
  // No purpose at all is refused before any domain read.
  if (!query.purpose) throw clinicalPurposeMissing();
  const learner = await resolveClinicalLearner(
    prisma,
    ctx.tenantId,
    query.learner_id,
    ctx.scope,
  );
  const granted = await requireReadProjection(
    purposes,
    { tenantId: ctx.tenantId, actorId: ctx.actorId, ...learner },
    resource,
    query.purpose,
  );
  // Data Ownership: no tenant-wide scope ever reads clinical content; the
  // clinical projection needs a school scope that names the learner's leaf.
  const leafScoped =
    ctx.scope !== undefined &&
    !ctx.scope.tenantWide &&
    ctx.scope.organizationIds.includes(learner.organizationId);
  const projection = leafScoped ? granted : ClinicalProjection.GENERAL;
  return {
    learner,
    projection,
    limit: clinicalPageLimit(query.limit),
    cursorId: decodeClinicalCursor(query.cursor),
  };
}

/**
 * GET /clinical/encounters: one learner's encounters, newest first, keyset
 * paged. The page, its clinical items and the read audit fact share one
 * transaction, so a read that cannot be audited returns nothing.
 */
export async function listClinicalEncounters(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  query: ClinicalListQueryDto,
): Promise<ClinicalEncounterPageDto> {
  const { learner, projection, limit, cursorId } = await prepareRead(
    prisma,
    purposes,
    ctx,
    query,
    'encounter',
  );
  return prisma.$transaction(async (tx) => {
    const rows = await tx.clinic_visits.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: learner.organizationId,
        student_id: learner.learnerId,
        deleted_at: null,
        restricted_at: null,
      },
      take: limit + 1,
      ...pageArgs(cursorId),
    });
    const { page, next_cursor } = splitPage(rows, limit);
    const items =
      projection === ClinicalProjection.CLINICAL
        ? await readScopedItems(
            tx,
            ctx.tenantId,
            learner.organizationId,
            page.map((r) => r.id),
          )
        : new Map<string, ClinicVisitClinicalFields>();
    await auditClinicalFact(tx, {
      tenantId: ctx.tenantId,
      organizationId: learner.organizationId,
      actorId: ctx.actorId,
      action: 'READ',
      resourceType: 'ClinicalEncounter',
      changes: {
        operation: 'clinical-encounter.list',
        projection,
        purpose: query.purpose ?? null,
        row_count: page.length,
      },
    });
    return {
      data: page.map((r) =>
        toClinicalEncounterDto(r, projection, items.get(r.id)),
      ),
      next_cursor,
      limit,
      projection,
    };
  });
}

type OrderRow = Prisma.clinical_medication_ordersGetPayload<
  Record<string, never>
>;

/**
 * Order list item. The general projection carries identity and version only;
 * the medication, dose-instruction and safety-review references need the
 * clinical content capability. The platform never supplies a dose.
 */
export function toMedicationOrderListItem(
  row: OrderRow,
  projection: ClinicalProjection,
): ClinicalMedicationOrderListItemDto {
  return {
    schema_version: 1,
    id: row.id,
    order_group_id: row.order_group_id,
    version_no: row.version_no,
    created_at: row.created_at.toISOString(),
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

/** GET /clinical/medication-orders: one learner's order versions, keyset paged. */
export async function listClinicalMedicationOrders(
  prisma: PrismaService,
  purposes: ClinicalReadPurposePort,
  ctx: ClinicalReadContext,
  query: ClinicalListQueryDto,
): Promise<ClinicalMedicationOrderPageDto> {
  const { learner, projection, limit, cursorId } = await prepareRead(
    prisma,
    purposes,
    ctx,
    query,
    'medication-order',
  );
  return prisma.$transaction(async (tx) => {
    const rows = await tx.clinical_medication_orders.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: learner.organizationId,
        learner_id: learner.learnerId,
      },
      take: limit + 1,
      ...pageArgs(cursorId),
    });
    const { page, next_cursor } = splitPage(rows, limit);
    await auditClinicalFact(tx, {
      tenantId: ctx.tenantId,
      organizationId: learner.organizationId,
      actorId: ctx.actorId,
      action: 'READ',
      resourceType: 'ClinicalMedicationOrder',
      changes: {
        operation: 'clinical-medication-order.list',
        projection,
        purpose: query.purpose ?? null,
        row_count: page.length,
      },
    });
    return {
      data: page.map((r) => toMedicationOrderListItem(r, projection)),
      next_cursor,
      limit,
      projection,
    };
  });
}

// ---------------------------------------------------------------------------
// Swagger composites (keep the controller within its line cap).
// ---------------------------------------------------------------------------

const IDEMPOTENCY_HEADER = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description:
    'Required. Bound with intent_id, actor/scope and the effect digest (FR-011). The legacy X-Idempotency-Key is also accepted.',
});

const DISABLED_NOTE =
  'Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.';

export const ClinicalCreateEncounterDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Record a clinical encounter (EncounterDto v1)',
      description: DISABLED_NOTE,
    }),
    IDEMPOTENCY_HEADER,
    ApiCreatedResponse({ type: ClinicalEncounterCreateResultDto }),
    ApiBadRequestResponse({
      description: 'Validation or missing Idempotency-Key',
    }),
    ApiForbiddenResponse({ description: 'No clinical encounter authority' }),
    ApiNotFoundResponse({
      description: 'Learner not found (identical body for every scope miss)',
    }),
    ApiConflictResponse({ description: 'Intent used for a different write' }),
    ApiUnprocessableEntityResponse({
      description: 'Consent/assent policy or learner assent missing',
    }),
  );

const listDocs = (summary: string, type: Type<unknown>) =>
  applyDecorators(
    ApiOperation({ summary, description: DISABLED_NOTE }),
    ApiOkResponse({ type }),
    ApiBadRequestResponse({ description: 'Invalid query or cursor' }),
    ApiForbiddenResponse({ description: 'No granted clinical read purpose' }),
    ApiNotFoundResponse({
      description: 'Learner not found (identical body for every scope miss)',
    }),
  );

export const ClinicalListEncountersDocs = () =>
  listDocs(
    'List one learner encounters (keyset; projection by capability)',
    ClinicalEncounterPageDto,
  );

export const ClinicalListMedicationOrdersDocs = () =>
  listDocs(
    'List one learner medication order versions (keyset; projection by capability)',
    ClinicalMedicationOrderPageDto,
  );
