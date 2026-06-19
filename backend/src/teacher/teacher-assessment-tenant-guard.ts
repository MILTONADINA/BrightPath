import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * R12-04: server-authoritative tenant enforcement for the teacher-module
 * assessment CREATE path (POST /teacher/assessments).
 *
 * The controller stamps tenant_id from req.tenantId (JWT-derived, trustworthy),
 * but class_id / subject_id / term_id come straight off the client body. The
 * Prisma DB role bypasses RLS, so an unchecked FK only needs to exist in SOME
 * tenant — a tenant-A teacher could otherwise attach the new assessment to
 * tenant B's class section / subject / term, whose later include:{classes,
 * subjects} joins (getTeacherAssessments / getAssessmentDetail) would leak that
 * tenant's PII, plus leave a dangling cross-tenant FK reference.
 *
 * This mirrors assessments/assessment-tenant-guard.ts (scopeAssessmentToCaller /
 * assertAssessmentRefsInTenant) but takes the already-resolved tenantId rather
 * than re-deriving it from a userId, because the teacher controller has already
 * stamped req.tenantId onto the payload. Required FKs (subject, class section)
 * are always checked; the optional term only when present.
 *
 * Throws AUTH_TENANT_MISMATCH (403) on any foreign reference.
 */
export async function assertTeacherAssessmentRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: {
    subject_id?: string | null;
    class_section_id?: string | null;
    term_id?: string | null;
  },
): Promise<void> {
  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('class section', refs.class_section_id, (id) =>
    prisma.class_sections.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('term', refs.term_id, (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

async function assertRefOwned(
  label: string,
  id: string | null | undefined,
  lookup: (id: string) => Promise<{ id: string } | null>,
): Promise<void> {
  if (!id) return;
  const owned = await lookup(id);
  if (!owned) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      `The referenced ${label} is not in your tenant`,
      { label, id },
    );
  }
}
