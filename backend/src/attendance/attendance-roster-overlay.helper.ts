import { PrismaService } from '../prisma/prisma.service';

/**
 * The current status of each learner in one roster page (FR-010). A learner whose
 * mark was corrected shows the status of the latest accepted correction (highest
 * version_no); otherwise the committed mark stands. The committed mark is never
 * rewritten: the overlay is computed at read time, in the caller's tenant AND school.
 */
export async function overlayCorrectedStatuses(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  sessionId: string,
  marks: { learner_id: string; status: string }[],
): Promise<{ learner_id: string; status: string }[]> {
  if (marks.length === 0) return [];
  const corrections = await prisma.attendance_corrections.findMany({
    // prisma-scan-allow-unbounded -- bounded by the page's learner ids (at most one
    // page of learners); the latest version per learner is chosen below.
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      session_id: sessionId,
      learner_id: { in: marks.map((m) => m.learner_id) },
    },
    select: { learner_id: true, version_no: true, status: true },
  });
  const latest = new Map<string, { version_no: number; status: string }>();
  for (const correction of corrections) {
    const seen = latest.get(correction.learner_id);
    if (!seen || correction.version_no > seen.version_no) {
      latest.set(correction.learner_id, correction);
    }
  }
  return marks.map((m) => ({
    learner_id: m.learner_id,
    status: latest.get(m.learner_id)?.status ?? m.status,
  }));
}
