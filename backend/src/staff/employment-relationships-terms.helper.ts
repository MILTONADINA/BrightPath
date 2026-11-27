import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decideEmploymentTerms,
  type TermsRefusal,
} from '../common/graph-employment-relationships-policy-helper';
import {
  type EmploymentTx,
  toIsoDateValue,
} from './employment-relationships.helper';
import type {
  EmploymentRelationshipsCreateDto,
  EmploymentRelationshipsVersionDto,
} from './dto/employment-relationships.dto';

export type EmploymentPeriod = { from: Date; to: Date | null };

const TERMS_REFUSAL: Record<TermsRefusal, [ErrorCode, string]> = {
  LEAF_OUT_OF_SCOPE: [
    ErrorCode.EMPLOYMENT_NOT_FOUND,
    'Employment record not found',
  ],
  PROOF_MISSING: [
    ErrorCode.EMPLOYMENT_PROOF_REQUIRED,
    'Contract proof is required',
  ],
  INVALID_PERIOD: [
    ErrorCode.EMPLOYMENT_PERIOD_INVALID,
    'The end date must be after the start date',
  ],
  OVERLAP: [
    ErrorCode.EMPLOYMENT_OVERLAP,
    'An active employment already covers these dates at this school',
  ],
};

export function employmentPeriod(from: string, to?: string): EmploymentPeriod {
  return { from: toIsoDateValue(from), to: to ? toIsoDateValue(to) : null };
}

/**
 * Refuse a missing proof, an inverted period or an overlap with another active
 * employment of the same person at the same leaf. Reads are tenant + leaf
 * predicated and bounded.
 */
export async function assertEmploymentTerms(
  tx: EmploymentTx,
  input: {
    tenantId: string;
    organizationId: string;
    staffId: string;
    period: EmploymentPeriod;
    proof: { proof_class?: string; proof_issuer?: string; proof_date?: string };
    excludeEmploymentId: string | null;
  },
): Promise<void> {
  const active = await tx.hr_employments.findMany({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      staff_id: input.staffId,
      status: 'active',
      ...(input.excludeEmploymentId
        ? { NOT: { id: input.excludeEmploymentId } }
        : {}),
    },
    select: { effective_from: true, effective_to: true },
    take: 100,
  });
  const { proof } = input;
  const decision = decideEmploymentTerms({
    leafInScope: true,
    proofPresent: Boolean(
      proof.proof_class && proof.proof_issuer && proof.proof_date,
    ),
    period: input.period,
    activePeriods: active.map((a) => ({
      from: a.effective_from,
      to: a.effective_to,
    })),
  });
  if (!decision.ok) {
    const [code, message] = TERMS_REFUSAL[decision.reason];
    throw new DomainException(code, message);
  }
}

/** Append-only version row data (actor, reason, prior version, proof). */
export function employmentVersionData(input: {
  tenantId: string;
  organizationId: string;
  employmentId: string;
  version: number;
  priorVersionId: string | null;
  period: EmploymentPeriod;
  dto: EmploymentRelationshipsCreateDto | EmploymentRelationshipsVersionDto;
  actorId: string;
  reason: string | null;
}) {
  const { dto } = input;
  return {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
    employment_id: input.employmentId,
    version: input.version,
    effective_from: input.period.from,
    effective_to: input.period.to,
    terms_ref: dto.terms_ref ?? null,
    proof_class: dto.proof_class,
    proof_issuer: dto.proof_issuer,
    proof_date: toIsoDateValue(dto.proof_date),
    reason: input.reason,
    actor_id: input.actorId,
    prior_version_id: input.priorVersionId,
    intent_id: dto.intent_id,
  };
}

export function employmentVersionConflict(): DomainException {
  return new DomainException(
    ErrorCode.EMPLOYMENT_VERSION_CONFLICT,
    'The record changed while you were editing; reload and try again',
  );
}

/**
 * Append version n+1. The head pointer moves FIRST with compare-and-set on the
 * version the actor read, so a lost race is refused before any row is written
 * (SC-005: the earlier version stays byte-identical, independent of rollback).
 * Prior version rows are never updated; only the new row is inserted and the
 * head is pointed at it.
 */
export async function appendEmploymentVersion(
  tx: EmploymentTx,
  input: {
    tenantId: string;
    employment: {
      id: string;
      organization_id: string;
      current_version: number;
      current_version_id: string | null;
    };
    period: EmploymentPeriod;
    dto: EmploymentRelationshipsVersionDto;
    actorId: string;
  },
) {
  const { employment, dto } = input;
  const next = employment.current_version + 1;
  const head = {
    id: employment.id,
    tenant_id: input.tenantId,
    organization_id: employment.organization_id,
  };
  const claimed = await tx.hr_employments.updateMany({
    where: { ...head, current_version: dto.expected_version },
    data: {
      current_version: next,
      effective_from: input.period.from,
      effective_to: input.period.to,
      updated_at: new Date(),
    },
  });
  if (claimed.count !== 1) throw employmentVersionConflict();
  const version = await tx.hr_employment_versions.create({
    data: employmentVersionData({
      tenantId: input.tenantId,
      organizationId: employment.organization_id,
      employmentId: employment.id,
      version: next,
      priorVersionId: employment.current_version_id,
      period: input.period,
      dto,
      actorId: input.actorId,
      reason: dto.reason,
    }),
  });
  await tx.hr_employments.updateMany({
    where: { ...head, current_version: next },
    data: { current_version_id: version.id },
  });
  return version;
}
