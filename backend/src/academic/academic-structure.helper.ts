import {
  BadRequestException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import type {
  AcademicStructureRefusal,
  PolicyStatusSemantics,
  Verdict,
  WeightDefinition,
} from '../common/graph-academic-structure-policy-helper';
import type { PolicyVersion } from './assessment-policy-versions.helper';

import type { DefinitionVersion } from './assessment-definition-binding.helper';
import type {
  AssessmentDefinitionVersionDto,
  AssessmentPolicyVersionDto,
} from './dto/academic-structure.dto';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../audit/integrity/user-mutation-fact.helper';
import {
  liveAssignmentOnly,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

/**
 * Shared authority, refusal and mapping helpers for BPA-ACADEMIC-STRUCTURE (feature 02).
 * Authority is a capability: policy publish/supersede and assessment define/change are
 * separate role sets, and no role rank grants either (INV-AUTHZ-001).
 */

/** Publishing or superseding a grading policy (US-02.1). A teacher is not in this set. */
export const ACADEMIC_POLICY_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
] as const;

/** Defining or superseding an assessment (US-02.2). Each definer also needs a live assignment. */
export const ACADEMIC_DEFINE_ROLES = [
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.HOD_TVET,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

const REFUSAL_STATUS: Record<AcademicStructureRefusal, HttpStatus> = {
  NUMERIC_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  MAX_NOT_POSITIVE: HttpStatus.UNPROCESSABLE_ENTITY,
  SCORE_OUT_OF_RANGE: HttpStatus.UNPROCESSABLE_ENTITY,
  WEIGHT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  WEIGHT_MISSING: HttpStatus.UNPROCESSABLE_ENTITY,
  WEIGHT_POLICY_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  COMPONENT_UNKNOWN: HttpStatus.UNPROCESSABLE_ENTITY,
  WEIGHTS_OVERLAP: HttpStatus.UNPROCESSABLE_ENTITY,
  WEIGHTS_INCOMPLETE: HttpStatus.UNPROCESSABLE_ENTITY,
  POLICY_REQUIRED_TOTAL_MISSING: HttpStatus.UNPROCESSABLE_ENTITY,
  ROUNDING_POLICY_UNKNOWN: HttpStatus.UNPROCESSABLE_ENTITY,
  STATUS_UNDEFINED: HttpStatus.UNPROCESSABLE_ENTITY,
  DATE_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  UNIT_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  POLICY_STALE: HttpStatus.UNPROCESSABLE_ENTITY,
  ASSESSMENT_POLICY_NOT_CONFIGURED: HttpStatus.CONFLICT,
  NO_ASSIGNMENT: HttpStatus.FORBIDDEN,
  CORE_SCHOOL_OUTCOME_NOT_ENABLED: HttpStatus.FORBIDDEN,
  COLLISION: HttpStatus.CONFLICT,
  STALE_BASE_VERSION: HttpStatus.CONFLICT,
  IDEMPOTENCY_KEY_REUSED: HttpStatus.CONFLICT,
  RESPONSIBLE_ACTOR_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
};

const REFUSAL_MESSAGE: Record<AcademicStructureRefusal, string> = {
  NUMERIC_INVALID: 'Enter a plain decimal number.',
  MAX_NOT_POSITIVE: 'The maximum score must be greater than zero.',
  SCORE_OUT_OF_RANGE: 'The score must be between zero and the maximum.',
  WEIGHT_INVALID: 'The weight must be greater than zero and at most 100.',
  WEIGHT_MISSING: 'A component has no weight. Calculation is refused.',
  WEIGHT_POLICY_MISMATCH:
    'This weight differs from the grading policy weight for this component.',
  COMPONENT_UNKNOWN:
    'This component is not configured in the current grading policy.',
  WEIGHTS_OVERLAP:
    'These weights overlap or leave gaps. Fix the weights so every component is counted exactly once.',
  WEIGHTS_INCOMPLETE:
    'These weights overlap or leave gaps. Fix the weights so every component is counted exactly once.',
  POLICY_REQUIRED_TOTAL_MISSING:
    'The grading policy has no weight total configured.',
  ROUNDING_POLICY_UNKNOWN: 'Choose a rounding policy from the list.',
  STATUS_UNDEFINED:
    'This status has no treatment in the grading policy yet. Not entered is not zero.',
  DATE_INVALID: 'Enter a valid date inside the policy effective period.',
  UNIT_REQUIRED: 'Enter a unit for the assessment.',
  POLICY_STALE:
    'The grading policy changed after you opened this. Reload to use the current version.',
  ASSESSMENT_POLICY_NOT_CONFIGURED:
    'This school has no published grading policy yet. An administrator must publish one before assessments can be defined.',
  NO_ASSIGNMENT:
    'You have no subject and cohort assignment for the current period.',
  CORE_SCHOOL_OUTCOME_NOT_ENABLED:
    'This outcome is not enabled for this school.',
  COLLISION:
    'An assessment for this subject, cohort and period already exists. Open it or change the component.',
  STALE_BASE_VERSION: 'This changed since you opened it. Reload and try again.',
  IDEMPOTENCY_KEY_REUSED:
    'This request key was already used for a different change. Start a new change.',
  RESPONSIBLE_ACTOR_INVALID:
    'Each responsible person must hold a current assignment for this subject, cohort and period in this school.',
};

/** Authenticated request shape of the academic structure routes (tenant, actor, school scope). */
export type AcademicRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
  /** Every (role, school) row the caller holds in this tenant (set by RolesGuard). */
  roleRows?: ActorRoleRow[];
  /**
   * The catalogue grants that admitted the route (set by SchoolCapabilityGuard on the
   * @SkipRoles() routes). Authority there is the grant, never roleRows.
   */
  schoolCapabilityGrants?: readonly SchoolCapabilityGrant[];
};

/**
 * A refusal carries a working code (feature 53 registers the final names) and a visible message.
 * Every refusal is raised inside the mutation transaction that owns its effect, before commit, so
 * the whole transaction rolls back: it is a proven no-effect outcome and releases the Idempotency-Key
 * reservation (PR #562 finding 1). A refusal must therefore never be raised after a commit.
 */
export class AcademicStructureRefusalException extends HttpException {
  readonly provenNoEffect = true as const;

  constructor(
    public readonly refusal: AcademicStructureRefusal,
    /** FR-005: optional retained-intent body (academic-stale-refusal.helper.ts); never persisted. */
    details?: Record<string, unknown>,
  ) {
    super(
      {
        code: refusal,
        message: REFUSAL_MESSAGE[refusal],
        ...(details ? { details } : {}),
      },
      REFUSAL_STATUS[refusal],
    );
  }
}

export function throwIfRefused<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new AcademicStructureRefusalException(verdict.refusal);
  return verdict.value;
}

/**
 * One body for every "not visible to you" case: unknown id, foreign tenant, sibling school
 * and unauthorized resource (INV-AUTHZ-025). Never reveals which one applied.
 */
export function academicNotFound(): NotFoundException {
  return new NotFoundException('Academic record not found');
}

/** Caller may act on this school; otherwise the identical not-found body. */
export function assertSchoolInScope(
  scope: ActorOrganizationScope | undefined,
  organizationId: string,
): void {
  if (!scope || !scopeCoversOrganization(scope, organizationId)) {
    throw academicNotFound();
  }
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/** Effectful mutations carry Idempotency-Key (SECURITY_SPEC 1.5); the global interceptor replays. */
export function requireAcademicIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

/**
 * Audit fact written on the same transaction client as the effect (BP-AUDIT-WRITE-001). Ids only.
 * Beside the legacy row it appends the chained MUTATION fact for `operation` in the same
 * transaction (feature 15 FR-002/FR-003), so a failed fact rolls the effect back.
 */
export async function writeAcademicAudit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: { organization_id: string } & Record<string, string | number | null>,
  operation: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes,
      status: 'success',
    },
  });
  await appendAuditFact(
    tx,
    userMutationFact({
      tenantId,
      organizationId: changes.organization_id,
      operation,
      actorId: userId,
      targetRef: `${resourceType}:${resourceId}`,
    }),
  );
}

/**
 * Live assignment for the subject and cohort, read at commit. A live assignment is an ACTIVE
 * class section of the cohort whose class belongs to the academic year of the requested period
 * (PR #562 finding 2). The period is resolved in the tenant; an unknown period is not live.
 * FR-004: bound to the target school and to the cohort's own school, so an assignment held in a
 * sibling school of the same tenant never satisfies a definition written under `organizationId`.
 */
export async function hasLiveSubjectCohortAssignment(
  tx: Pick<Prisma.TransactionClient, 'class_subjects' | 'terms'> &
    AssignmentReaderClient,
  tenantId: string,
  userId: string,
  cohortId: string,
  subjectId: string,
  organizationId: string,
  periodId: string,
): Promise<boolean> {
  const period = await tx.terms.findFirst({
    where: { id: periodId, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!period) return false;
  const row = await tx.class_subjects.findFirst({
    where: {
      tenant_id: tenantId,
      subject_id: subjectId,
      teacher_id: userId,
      ...(await liveAssignmentOnly(tx, tenantId, userId)),
      class_sections: {
        is_active: true,
        class_id: cohortId,
        tenant_id: tenantId,
        classes: {
          organization_id: organizationId,
          tenant_id: tenantId,
          academic_year_id: period.academic_year_id,
        },
      },
    },
    select: { id: true },
  });
  return row !== null;
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

const STATUS_KEYS = [
  'ABSENT',
  'EXEMPT',
  'ACCOMMODATED',
  'NOT_ASSESSED',
] as const;

function isJsonObject(value: Prisma.JsonValue): value is Prisma.JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Stored JSON to the pure helper's weight list; malformed entries stay visible as refusals. */
export function parseWeights(json: Prisma.JsonValue): WeightDefinition[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((entry) => {
    if (!isJsonObject(entry)) return [];
    const key = entry.component_key;
    const weight = entry.weight;
    if (typeof key !== 'string' || typeof weight !== 'string') return [];
    return [{ component_key: key, weight }];
  });
}

/** Only an explicit EXCLUDED treatment is kept; any other status stays undefined (refused, never zero). */
export function parseStatusSemantics(
  json: Prisma.JsonValue,
): PolicyStatusSemantics {
  const out: PolicyStatusSemantics = {};
  if (!isJsonObject(json)) return out;
  for (const key of STATUS_KEYS) {
    if (json[key] === 'EXCLUDED') out[key] = 'EXCLUDED';
  }
  return out;
}

/** Row to the pure helper's shape. Weights stay decimal strings; no number conversion. */
export function toPolicyVersion(row: {
  id: string;
  version: number;
  effective_from: Date;
  effective_to: Date | null;
  rounding_policy: string;
  required_total: Prisma.Decimal;
  weights: Prisma.JsonValue;
  status_semantics: Prisma.JsonValue;
}): PolicyVersion {
  return {
    id: row.id,
    version: row.version,
    effective_from: isoDate(row.effective_from),
    effective_to: row.effective_to ? isoDate(row.effective_to) : null,
    rounding_policy: row.rounding_policy,
    required_total: row.required_total.toFixed(4),
    weights: parseWeights(row.weights),
    status_semantics: parseStatusSemantics(row.status_semantics),
  };
}

export function toPolicyVersionDto(
  row: Parameters<typeof toPolicyVersion>[0] & {
    organization_id: string;
    descriptor_profile_key: string | null;
  },
): AssessmentPolicyVersionDto {
  const v = toPolicyVersion(row);
  return {
    id: v.id,
    organization_id: row.organization_id,
    version: v.version,
    effective_from: v.effective_from,
    effective_to: v.effective_to,
    rounding_policy: v.rounding_policy,
    required_total: v.required_total,
    weights: v.weights.map((w) => ({
      component_key: w.component_key,
      weight: String(w.weight),
    })),
    status_semantics: {
      ...(isJsonObject(row.status_semantics)
        ? toStringMap(row.status_semantics)
        : {}),
    },
    descriptor_profile_key: row.descriptor_profile_key,
  };
}

function toStringMap(json: Prisma.JsonObject): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(json)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

export function toDefinitionVersionDto(
  identity: {
    id: string;
    organization_id: string;
    period_id: string;
    subject_id: string;
    cohort_id: string;
    component_key: string;
  },
  row: {
    version: number;
    supersedes_version: number | null;
    policy_version_id: string;
    max_score: Prisma.Decimal;
    unit: string;
    weight: Prisma.Decimal;
    assessment_date: Date;
  },
  responsibleActorIds: readonly string[] = [],
): AssessmentDefinitionVersionDto {
  return {
    definition_id: identity.id,
    organization_id: identity.organization_id,
    period_id: identity.period_id,
    subject_id: identity.subject_id,
    cohort_id: identity.cohort_id,
    component_key: identity.component_key,
    version: row.version,
    supersedes_version: row.supersedes_version,
    policy_version_id: row.policy_version_id,
    max_score: row.max_score.toFixed(4),
    unit: row.unit,
    weight: row.weight.toFixed(4),
    assessment_date: isoDate(row.assessment_date),
    responsible_actor_ids: [...responsibleActorIds],
  };
}

/** Pure-helper view of a stored definition version (for collision and supersession checks). */
export function toDefinitionVersion(
  identity: {
    id: string;
    period_id: string;
    subject_id: string;
    cohort_id: string;
    component_key: string;
  },
  row: {
    version: number;
    supersedes_version: number | null;
    policy_version_id: string;
    max_score: Prisma.Decimal;
    unit: string;
    weight: Prisma.Decimal;
    assessment_date: Date;
  },
): DefinitionVersion {
  return {
    definition_id: identity.id,
    period_id: identity.period_id,
    subject_id: identity.subject_id,
    cohort_id: identity.cohort_id,
    component_key: identity.component_key,
    version: row.version,
    supersedes_version: row.supersedes_version,
    policy_version_id: row.policy_version_id,
    max_score: row.max_score.toFixed(4),
    unit: row.unit,
    weight: row.weight.toFixed(4),
    assessment_date: isoDate(row.assessment_date),
  };
}

/** Keyset page: at most `limit` rows (<= 100) plus the cursor for the next page. */
export function keysetPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => string,
): { items: T[]; has_more: boolean; next_cursor: string | null } {
  const items = rows.slice(0, limit);
  const has_more = rows.length > limit;
  return {
    items,
    has_more,
    next_cursor:
      has_more && items.length > 0 ? cursorOf(items[items.length - 1]) : null,
  };
}

/**
 * Per-school row lock taken before any policy or definition read that decides a write.
 * Serialises publish, supersede and define for one school (INV-CONC-001); the tenant and
 * school predicates make a foreign id lock nothing and answer the identical not-found body.
 */
export async function lockSchoolRow(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<void> {
  assertSchoolInScope(scope, organizationId);
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.organizations
     WHERE id = ${organizationId}::uuid AND tenant_id = ${tenantId}::uuid
     FOR UPDATE`;
  if (locked.length === 0) throw academicNotFound();
}
