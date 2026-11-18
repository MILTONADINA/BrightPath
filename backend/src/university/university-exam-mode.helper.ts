import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-001 examination modes. Each mode is activated independently; the latest
 * activation version for a (tenant, mode) pair decides whether that mode may
 * run. No mode borrows another mode's approval.
 */
export const EXAM_MODES = [
  'written',
  'practical',
  'oral',
  'competency',
  'external',
  'digital',
  'take_home',
] as const;

export type ExamMode = (typeof EXAM_MODES)[number];

export const DEFAULT_EXAM_MODE: ExamMode = 'written';

/** Latest activation for one mode in the tenant (highest version), or null. */
export function findLatestModeActivation(
  prisma: PrismaService,
  tenantId: string,
  examMode: ExamMode,
) {
  return prisma.university_exam_mode_activations.findFirst({
    where: { tenant_id: tenantId, exam_mode: examMode },
    orderBy: { activation_version: 'desc' },
  });
}

/**
 * Refuse a sitting in a mode whose latest activation is absent or withdrawn.
 * A missing row is refusal: no mode is approved by default.
 */
export async function assertExamModeApproved(
  prisma: PrismaService,
  tenantId: string,
  examMode: ExamMode,
): Promise<void> {
  const latest = await findLatestModeActivation(prisma, tenantId, examMode);
  if (!latest || latest.status !== 'approved') {
    throw new ConflictException(
      `Exam mode ${examMode} is not approved for this tenant`,
    );
  }
}
