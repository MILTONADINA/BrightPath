import { ConflictException, NotFoundException } from '@nestjs/common';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { UserRole } from '../auth/roles.decorator';
import type { EnrolmentTx } from './enrolment-create-helper';
import { CreateEnrolmentPolicyDraftDto } from './dto/create-enrolment-policy-draft.dto';

/**
 * Who may draft and publish a school's enrolment-prerequisite policy. Creating
 * an enrolment is wider (ACADEMIC_ENROLLMENT_WRITE_ROLES); configuring the
 * prerequisite is a school-administration act (LB-07-ACADEMIC).
 */
export const ENROLMENT_POLICY_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

export interface PolicyVersionRow {
  id: string;
  organization_id: string;
  version_no: number;
  status: string;
  configuration: unknown;
  published_by: string | null;
  published_at: Date | null;
  intent_id: string | null;
  publish_intent_id: string | null;
  created_at: Date;
}

export function policyDraftDigest(dto: CreateEnrolmentPolicyDraftDto) {
  return idempotencyFingerprint('enrolment-policy-draft', {
    organization_id: dto.organization_id,
    prerequisite_kinds: dto.prerequisite_kinds,
  });
}

export function policyIntentReused() {
  return new ConflictException({
    code: 'ENROLMENT_POLICY_INTENT_REUSED',
    message: 'intent_id was already used for a different policy draft',
  });
}

export function policyPublishIntentReused() {
  return new ConflictException({
    code: 'ENROLMENT_POLICY_PUBLISH_INTENT_REUSED',
    message: 'publish intent_id was already used for another policy version',
  });
}

export function policyNotDraft() {
  return new ConflictException({
    code: 'ENROLMENT_POLICY_NOT_DRAFT',
    message:
      'Only a draft policy version can be published; published versions are immutable',
  });
}

export function policyNotFound() {
  return new NotFoundException('Policy version not found at this school');
}

/** Scoped read of one policy version: tenant AND school are both predicated. */
export async function loadPolicyVersion(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  versionId: string,
): Promise<PolicyVersionRow | null> {
  return tx.enrolment_prerequisite_policy_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
  });
}

/** Next version number for one school, read under the school's policy lock. */
export async function nextPolicyVersionNo(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
): Promise<number> {
  const last = await tx.enrolment_prerequisite_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  return (last?.version_no ?? 0) + 1;
}

export function policyView(row: PolicyVersionRow) {
  const configuration = row.configuration as {
    prerequisite_kinds?: string[];
  } | null;
  return {
    id: row.id,
    organization_id: row.organization_id,
    version_no: row.version_no,
    status: row.status,
    prerequisite_kinds: configuration?.prerequisite_kinds ?? [],
    published_at: row.published_at ? row.published_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
  };
}
