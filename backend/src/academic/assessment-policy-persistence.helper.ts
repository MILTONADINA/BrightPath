import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  PolicyDraft,
  PolicyVersion,
} from './assessment-policy-versions.helper';
import {
  parseStatusSemantics,
  toPolicyVersion,
} from './academic-structure.helper';
import type { AssessmentPolicyContentDto } from './dto/academic-structure.dto';

/**
 * Policy-version reads shared by the policy and definition services. Every query
 * predicates tenant and school (Prisma runs as service_role and bypasses RLS).
 */
export const POLICY_SELECT = {
  id: true,
  organization_id: true,
  version: true,
  effective_from: true,
  effective_to: true,
  rounding_policy: true,
  required_total: true,
  weights: true,
  status_semantics: true,
  descriptor_profile_key: true,
} as const;

type PolicyReader = Pick<
  Prisma.TransactionClient,
  'assessment_policy_versions'
>;

/** The one open-ended (current) version of a school, or null when none is published. */
export function loadCurrentPolicy(
  tx: PolicyReader,
  tenantId: string,
  organizationId: string,
) {
  return tx.assessment_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      effective_to: null,
    },
    select: POLICY_SELECT,
  });
}

/**
 * A specific version, for interpreting a result under the version it was bound to. The school
 * predicate is explicit: a definition is interpreted only under a policy of its own school (FR-004).
 */
export function loadPolicyById(
  reader: PolicyReader,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return reader.assessment_policy_versions.findFirst({
    where: { id, tenant_id: tenantId, organization_id: organizationId },
    select: POLICY_SELECT,
  });
}

export function draftOf(dto: AssessmentPolicyContentDto): PolicyDraft {
  return {
    effective_from: dto.effective_from,
    rounding_policy: dto.rounding_policy,
    required_total: dto.required_total,
    weights: dto.weights,
    status_semantics: parseStatusSemantics(dto.status_semantics ?? {}),
  };
}

/** Upper bound on one school's assessment policy versions. */
export const POLICY_VERSION_LIMIT = 500;

export function loadPolicyVersions(
  tx: Pick<Prisma.TransactionClient, 'assessment_policy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<PolicyVersion[]> {
  return tx.assessment_policy_versions
    .findMany({
      where: { tenant_id: tenantId, organization_id: organizationId },
      select: POLICY_SELECT,
      orderBy: { version: 'asc' },
      // Bounded, and still fail closed: the version history must be complete.
      take: POLICY_VERSION_LIMIT + 1,
    })
    .then((rows) => {
      if (rows.length > POLICY_VERSION_LIMIT) {
        throw new ConflictException(
          'Too many assessment policy versions to load the complete history',
        );
      }
      return rows.map((row) => toPolicyVersion(row));
    });
}

/** Inserts one immutable policy version (the caller holds the school row lock). */
export function insertPolicyVersion(
  tx: Pick<Prisma.TransactionClient, 'assessment_policy_versions'>,
  actorId: string,
  tenantId: string,
  organizationId: string,
  created: PolicyVersion,
  dto: AssessmentPolicyContentDto,
) {
  return tx.assessment_policy_versions.create({
    data: {
      id: created.id,
      tenant_id: tenantId,
      organization_id: organizationId,
      version: created.version,
      effective_from: new Date(`${created.effective_from}T00:00:00.000Z`),
      effective_to: null,
      rounding_policy: created.rounding_policy,
      required_total: created.required_total,
      weights: created.weights.map((w) => ({
        component_key: w.component_key,
        weight: String(w.weight),
      })),
      status_semantics: parseStatusSemantics(
        dto.status_semantics ?? {},
      ) as Prisma.InputJsonValue,
      descriptor_profile_key: dto.descriptor_profile_key ?? null,
      created_by: actorId,
    },
    select: POLICY_SELECT,
  });
}
