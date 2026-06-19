import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Per-assessment ceiling guard for JSS practical scores. The DTO only bounds
 * @Min(0); the real cap is data-driven (assessment.max_score, the percentage
 * divisor) so a score must not exceed it (>100%). Mirrors grades-import
 * assertScoreWithinBounds / rubric-max. Throws 400 on overflow.
 */
export function assertJssScoreWithinBounds(
  score: number,
  maxScore: number,
): void {
  if (score > maxScore) {
    throw new BadRequestException(
      `Score ${score} must not exceed the assessment max of ${maxScore}`,
    );
  }
}

/**
 * Server-authoritative tenant enforcement for JSS practical-score writes.
 *
 * recordScore upserts on the GLOBAL unique key (assessment_id, student_id)
 * (schema.prisma @@unique) and Prisma bypasses RLS. The caller's tenant is
 * used only on the create branch, so without verifying both referenced ids
 * belong to the caller's tenant a tenant-A caller who knows a tenant-B
 * (assessment_id, student_id) pair could overwrite that score via the update
 * branch. This resolves the caller's tenant, then confirms both ids are
 * in-tenant (404 on miss) before the write, and returns the resolved tenant.
 */
export async function resolveJssScoreTenant(
  prisma: PrismaService,
  userId: string,
  assessmentId: string,
  studentId: string,
): Promise<{ tenantId: string; maxScore: number }> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
  const tenantId = profile.tenant_id;

  const [assessment, student] = await Promise.all([
    prisma.jss_practical_assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { id: true, max_score: true },
    }),
    prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    }),
  ]);
  if (!assessment) throw new NotFoundException('Assessment not found');
  if (!student) throw new NotFoundException('Student not found');

  // max_score is the percentage divisor (Decimal(5,2), default 100). Surface it
  // so recordScore can reject a score above the assessment ceiling (>100%).
  return { tenantId, maxScore: Number(assessment.max_score ?? 100) };
}
