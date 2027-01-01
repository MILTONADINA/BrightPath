import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';

export const CORRECTION_SELECT = {
  id: true,
  commit_id: true,
  learner_id: true,
  intent_id: true,
  version_no: true,
  status: true,
  reason: true,
  policy_version_id: true,
  corrected_by: true,
  corrected_at: true,
} as const;

export interface CorrectionRow {
  id: string;
  commit_id: string;
  learner_id: string;
  intent_id: string;
  version_no: number;
  status: string;
  reason: string;
  policy_version_id: string;
  corrected_by: string;
  corrected_at: Date;
}

export interface CorrectionView {
  correction_id: string;
  commit_id: string;
  learner_id: string;
  intent_id: string;
  version_no: number;
  status: string;
  reason: string;
  policy_version_id: string;
  corrected_by: string;
  corrected_at: string;
}

export function toCorrectionView(row: CorrectionRow): CorrectionView {
  return {
    correction_id: row.id,
    commit_id: row.commit_id,
    learner_id: row.learner_id,
    intent_id: row.intent_id,
    version_no: row.version_no,
    status: row.status,
    reason: row.reason,
    policy_version_id: row.policy_version_id,
    corrected_by: row.corrected_by,
    corrected_at: row.corrected_at.toISOString(),
  };
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The published policy's correction window in whole days. Absent or non-integer
 * means the school has not configured one, so corrections are refused with the
 * same 409 as an unconfigured policy (no default window).
 */
export async function correctionWindowDays(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<number> {
  const policy = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: { configuration: true },
  });
  const configuration = policy?.configuration;
  const window =
    configuration &&
    typeof configuration === 'object' &&
    !Array.isArray(configuration)
      ? configuration.correction_window_days
      : undefined;
  if (typeof window !== 'number' || !Number.isInteger(window)) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
      'No published attendance policy with a correction window; corrections are refused',
    );
  }
  return window;
}

/** Rule 18: the published policy asks for a second person on a correction. */
export async function correctionNeedsSecondPerson(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  const policy = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: { configuration: true },
  });
  const configuration = policy?.configuration;
  return (
    !!configuration &&
    typeof configuration === 'object' &&
    !Array.isArray(configuration) &&
    configuration.correction_second_person === true
  );
}
