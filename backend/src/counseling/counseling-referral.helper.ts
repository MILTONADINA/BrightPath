import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateReferralDto, ReferralStatusDto } from './dto/referral.dto';

/** Tables the referral relationship predicate reads. Nothing else. */
export type ReferralRelationDb = Pick<
  Prisma.TransactionClient,
  'students' | 'staff' | 'student_enrollments'
>;

/** The stored referral fields the service reads. */
export interface ReferralRow {
  id: string;
  status: string;
  status_at: Date;
  request_digest: string;
}

/**
 * Digest of the effect-defining content of a referral (FR-004). A replay of the
 * same intent with a different learner, category or reason is a conflict.
 */
export function referralRequestDigest(dto: CreateReferralDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.learner_id,
        dto.category_code,
        dto.reason_short ?? null,
      ]),
    )
    .digest('hex');
}

/**
 * The referrer's projection: exactly id, status and status_at (FR-002). The
 * stored row is never returned, so no case, note or reason text can leak.
 */
export function toReferralStatusDto(row: ReferralRow): ReferralStatusDto {
  return {
    id: row.id,
    status: row.status,
    status_at: row.status_at.toISOString(),
  };
}

/**
 * The single refusal for every failed referral authority check (absent learner,
 * foreign school, missing capability, no class relationship). Identical for all
 * causes so a foreign learner id is indistinguishable from an absent one.
 */
export function referralNotFound(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_REFERRAL_NOT_FOUND,
    'Referral target not found.',
  );
}

/**
 * Relationship predicate for referral creation: the caller is the class teacher
 * of a section the learner is enrolled in, in the learner's own school. Returns
 * false for any missing link so the caller refuses with referralNotFound().
 */
export async function referrerRelatesToLearner(
  db: ReferralRelationDb,
  tenantId: string,
  organizationId: string,
  actorId: string,
  learnerId: string,
): Promise<boolean> {
  const staff = await db.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: actorId,
    },
    select: { id: true },
  });
  if (!staff) return false;
  const enrolment = await db.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: learnerId,
      deleted_at: null,
      class_sections: { class_teacher_id: staff.id },
    },
    select: { id: true },
  });
  return enrolment !== null;
}
