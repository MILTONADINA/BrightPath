import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { assertPrerequisiteIsDecision } from './enrolment-side-effect.guard';

/** Transaction-scoped Prisma surface used by every enrolment read and write. */
export type EnrolmentTx = Prisma.TransactionClient;

/** Coded refusals. The `code` is the stable machine-readable contract. */
export function prerequisiteNotConfigured() {
  return new ConflictException({
    code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
    message:
      'The school has no published enrolment-prerequisite policy; enrolment is refused until one is configured',
  });
}

export function prerequisiteKindNotConfigured() {
  return new ConflictException({
    code: 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED',
    message:
      'The prerequisite kind is not one the school published policy names',
  });
}

export function prerequisiteNotAuthorized() {
  return new ConflictException({
    code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
    message:
      'The referenced prerequisite is not an unconsumed authorized record for this learner and school',
  });
}

export function duplicateActiveEnrolment(scope: 'cohort' | 'year' = 'cohort') {
  return new ConflictException({
    code: 'ENROLMENT_DUPLICATE_ACTIVE',
    message:
      scope === 'year'
        ? 'The learner already has an active enrolment for this academic year'
        : 'The learner already has an active enrolment in this cohort version',
  });
}

export function intentReused() {
  return new ConflictException({
    code: 'ENROLMENT_INTENT_REUSED',
    message: 'intent_id was already used for a different enrolment request',
  });
}

export function cohortNotCurrent() {
  return new ConflictException({
    code: 'ENROLMENT_COHORT_NOT_CURRENT',
    message: 'The cohort version is not the published, current version',
  });
}

/** Stable digest of the effect-defining request content, used for intent replay. */
export function enrolmentRequestDigest(dto: CreateEnrolmentMembershipDto) {
  return idempotencyFingerprint('enrolment-membership-create', {
    organization_id: dto.organization_id,
    learner_id: dto.learner_id,
    cohort_version_id: dto.cohort_version_id,
    effective_from: dto.effective_from,
    prerequisite_record_id: dto.prerequisite_record_id,
  });
}

/**
 * The school's published prerequisite policy, or null. A configuration whose
 * kinds are not a non-empty list of strings is treated as unconfigured (fail closed).
 */
export async function loadPublishedPolicy(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
): Promise<{ id: string; prerequisiteKinds: string[] } | null> {
  const policy = await tx.enrolment_prerequisite_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: { id: true, configuration: true },
  });
  if (!policy) return null;
  const kinds = parsePrerequisiteKinds(policy.configuration);
  if (kinds.length === 0) return null;
  return { id: policy.id, prerequisiteKinds: kinds };
}

export function parsePrerequisiteKinds(configuration: unknown): string[] {
  if (
    !configuration ||
    typeof configuration !== 'object' ||
    Array.isArray(configuration)
  ) {
    return [];
  }
  const kinds = (configuration as Record<string, unknown>).prerequisite_kinds;
  if (!Array.isArray(kinds) || kinds.length === 0) return [];
  return kinds.every((kind) => typeof kind === 'string') ? kinds : [];
}

/** The learner must be a live student of this school. */
export async function assertLearnerAtSchool(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  learnerId: string,
): Promise<void> {
  const learner = await tx.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) throw new NotFoundException('Learner not found at this school');
}

/** The cohort version must exist at this school and be the published (current) version. */
export async function loadCurrentCohort(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  cohortVersionId: string,
): Promise<{ calendar_version_id: string }> {
  const cohort = await tx.academic_cohort_versions.findFirst({
    where: {
      id: cohortVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true, calendar_version_id: true },
  });
  if (!cohort)
    throw new NotFoundException('Cohort version not found at this school');
  if (cohort.status !== 'published') throw cohortNotCurrent();
  return { calendar_version_id: cohort.calendar_version_id };
}

/** The prerequisite must be unconsumed, for this learner and school, and of a configured kind. */
export async function assertPrerequisiteAuthorized(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  learnerId: string,
  prerequisiteId: string,
  kinds: readonly string[],
): Promise<void> {
  const prerequisite = await tx.enrolment_prerequisite_records.findFirst({
    where: {
      id: prerequisiteId,
      tenant_id: tenantId,
      organization_id: organizationId,
      learner_id: learnerId,
      consumed_at: null,
    },
    select: { prerequisite_kind: true },
  });
  if (!prerequisite || !kinds.includes(prerequisite.prerequisite_kind)) {
    throw prerequisiteNotAuthorized();
  }
  assertPrerequisiteIsDecision(prerequisite.prerequisite_kind);
}

export function membershipView(row: {
  id: string;
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  calendar_version_id: string;
  effective_from: Date;
  status: string;
  prerequisite_record_id: string;
  intent_id: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    learner_id: row.learner_id,
    cohort_version_id: row.cohort_version_id,
    calendar_version_id: row.calendar_version_id,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    status: row.status,
    prerequisite_record_id: row.prerequisite_record_id,
    intent_id: row.intent_id,
    created_at: row.created_at.toISOString(),
  };
}
