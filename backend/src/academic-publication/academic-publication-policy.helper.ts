import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicActor } from './academic-publication-actor.helper';

type Db = Prisma.TransactionClient;

/**
 * The school's signed, versioned assessment policy (LB-07 Option A). BrightPath
 * invents no policy value: a value the school has not supplied is `null`, and an
 * operation that needs it stays disabled.
 */
export interface SignedAcademicPolicy {
  id: string;
  version: number;
  moderationRequired: boolean;
  appealEnabled: boolean;
  appealWindowDays: number | null;
  appealEvidenceMinimum: number | null;
  bulkAttendanceEnabled: boolean;
  bulkGradeDraftEnabled: boolean;
}

/**
 * Load the current signed policy for the actor's school. With no signed
 * version every dependent operation is refused (LB-07-VALUES product-safety
 * default: "every dependent operation is disabled").
 */
export async function loadSignedAcademicPolicy(
  db: Db,
  actor: AcademicActor,
): Promise<SignedAcademicPolicy> {
  const row = await db.academic_publication_policies.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      signed_at: { not: null },
      superseded_at: null,
    },
    orderBy: { version: 'desc' },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.ACADEMIC_POLICY_NOT_SIGNED,
      'The school has no signed assessment policy; this operation is disabled',
    );
  }
  return {
    id: row.id,
    version: row.version,
    moderationRequired: row.moderation_required,
    appealEnabled: row.appeal_enabled,
    appealWindowDays: row.appeal_window_days,
    appealEvidenceMinimum: row.appeal_evidence_minimum,
    bulkAttendanceEnabled: row.bulk_attendance_enabled,
    bulkGradeDraftEnabled: row.bulk_grade_draft_enabled,
  };
}

/** Refuse a stage the school's written policy does not contain. */
export function assertStageEnabled(enabled: boolean, stage: string): void {
  if (!enabled) {
    throw new DomainException(
      ErrorCode.GRADE_STAGE_DISABLED,
      `The school's assessment policy has no ${stage} stage`,
    );
  }
}

/** A mandatory reason/notice: whitespace-only text is refused, not stored. */
export function requiredText(raw: string, field: string): string {
  const text = raw.trim();
  if (text.length === 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      `A ${field} is required`,
    );
  }
  return text;
}
