import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The six mode-specific references every profile must name (FR-016). */
export const CUSTODY_REF_FIELDS = [
  'custody_ref',
  'identity_ref',
  'accessible_participation_ref',
  'timing_ref',
  'submission_receipt_ref',
  'interruption_recovery_ref',
] as const;

export type CustodyRefs = Record<(typeof CUSTODY_REF_FIELDS)[number], string>;

/** The six references of a profile, in CUSTODY_REF_FIELDS order, and nothing else. */
export function custodyRefsOf(source: CustodyRefs): CustodyRefs {
  return Object.fromEntries(
    CUSTODY_REF_FIELDS.map((field) => [field, source[field]]),
  ) as CustodyRefs;
}

/**
 * FR-016 gate: every distinct exam mode among the slots needs its own current
 * custody profile. A missing profile refuses that mode with POLICY_MISSING; no
 * other mode's profile, and no paper or digital evidence, is borrowed.
 */
export async function assertModeCustodyDefined(
  tx: Prisma.TransactionClient,
  tenantId: string,
  slots: { exam_mode: string }[],
): Promise<void> {
  const modes = [...new Set(slots.map((s) => s.exam_mode))];
  for (const examMode of modes) {
    const profile = await tx.university_exam_mode_custody_profiles.findFirst({
      where: { tenant_id: tenantId, exam_mode: examMode },
      orderBy: { profile_version: 'desc' },
      select: { id: true },
    });
    if (!profile) {
      throw new DomainException(
        ErrorCode.POLICY_MISSING,
        'Exam mode has no custody profile; the mode is refused',
        { exam_mode: examMode },
      );
    }
  }
}
