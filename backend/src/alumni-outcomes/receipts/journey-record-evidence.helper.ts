/**
 * Feature 49 FR-021: a journey is published from its stored record, only while
 * consent, privacy and recovery evidence are all present, verified by another
 * person, unexpired and neither ended nor withdrawn.
 * PROVISIONAL: the journey is the signed-in portal, connected only, with no
 * provider. `admitted_in_profile` names the school's records, not a release
 * profile, and no release claim can rest on it (O-49-3, OWNER-PROVIDER-001).
 */
import type { Prisma } from '@prisma/client';
import { PLATFORM_MIN_COHORT } from '../alumni-metric-definition.helper';
import { requestDigest } from '../alumni-outcomes-intent.helper';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { JourneyReceipt } from '../governed-evidence/evidence-contract';
import { EvidenceApprovalRefusal } from '../governed-evidence/evidence-guard';
import { refused } from './act-guard.helper';

export const JOURNEY_SURFACE = 'PORTAL';
export const EVIDENCE_KINDS = ['CONSENT', 'PRIVACY', 'RECOVERY'] as const;

export function journeyDigest(record: {
  journey: string;
  consent_statement: string | null;
  privacy_statement: string | null;
  recovery_statement: string | null;
  valid_until: Date;
}): string {
  const {
    journey,
    consent_statement,
    privacy_statement,
    recovery_statement,
    valid_until,
  } = record;
  return requestDigest({
    journey,
    consent_statement,
    privacy_statement,
    recovery_statement,
    valid_until: valid_until.toISOString(),
  });
}

export async function journeyEvidence(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  recordId: string,
): Promise<JourneyReceipt | null> {
  const row = await tx.alumni_journey_records.findFirst({
    where: { ...leafWhere(ctx), id: recordId },
  });
  if (!row) return null;
  const verified = await tx.alumni_journey_record_verifications.findFirst({
    where: { ...leafWhere(ctx), record_id: recordId },
  });
  const ended = await tx.alumni_journey_record_endings.findFirst({
    where: { ...leafWhere(ctx), record_id: recordId },
  });
  if (!verified || ended) return null;
  if (
    !row.consent_statement ||
    !row.privacy_statement ||
    !row.recovery_statement ||
    journeyDigest(row) !== row.record_digest
  ) {
    return null;
  }
  const ref = `alumni_journey_records:${row.id}`;
  return {
    id: row.id,
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    family: 'JOURNEY',
    policy: {
      versionRef: ref,
      sourceInventoryRef: ref,
      purpose: 'alumni journey release evidence',
      audience: 'STAFF',
      legalBasisRef: `${ref}:consent`,
      retentionRef: `${ref}:privacy`,
      correctionRef: `${ref}:recovery`,
      methodologyRef: ref,
      publishedBy: verified.verified_by,
      authoredBy: row.entered_by,
      effectiveFrom: row.created_at,
      effectiveUntil: row.valid_until,
      minCohort: PLATFORM_MIN_COHORT,
    },
    snapshotAt: row.created_at,
    expiresAt: row.valid_until,
    sourceEvidenceRef: ref,
    reason: row.supersedes_submission_id ? 'REFRESH' : 'FIRST_RECORD',
    supersedesRef: row.supersedes_submission_id,
    evidence: {
      journey: row.journey,
      surface: JOURNEY_SURFACE,
      mode: 'CONNECTED_ONLY',
      admitted_in_profile: 'school-record:not-a-release-profile',
      provider_evidence_refs: [],
      merchant_evidence_ref: null,
      consent_evidence_ref: `${ref}:consent`,
      privacy_evidence_ref: `${ref}:privacy`,
      recovery_evidence_ref: `${ref}:recovery`,
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    },
    cacheVerifiedUntil: null,
  };
}

/** Never by its author, only the newest record, only as reviewed. */
export async function assertJourneyPublishable(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  recordId: string,
  reviewed: string,
): Promise<void> {
  const row = await tx.alumni_journey_records.findFirst({
    where: { ...leafWhere(ctx), id: recordId },
  });
  // No record here: the step itself answers that it is unavailable.
  if (!row) return;
  if (row.entered_by === ctx.actorId) {
    throw new EvidenceApprovalRefusal(
      'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      ctx,
      'JOURNEY',
    );
  }
  const newest = await tx.alumni_journey_records.findFirst({
    where: { ...leafWhere(ctx), journey: row.journey },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (newest?.id !== row.id || reviewed !== row.record_digest) {
    refused(
      'ALUMNI.EVIDENCE.SOURCE_CHANGED',
      'A newer or different record exists. Review it again.',
    );
  }
}
