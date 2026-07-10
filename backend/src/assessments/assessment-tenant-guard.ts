import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { clampCreateAssessmentStatus } from './assessment-status-transition';

/**
 * Server-authoritative tenant enforcement for assessment writes.
 *
 * Both assessment create paths (assessments/ and grades/assessments/) accept a
 * `tenant_id` on the body, but it must NEVER be trusted — the Prisma DB role
 * bypasses RLS, so a tenant-A teacher could otherwise inject an assessment into
 * tenant B by sending a foreign tenant_id (mass-assignment), or attach the new
 * assessment to a foreign subject/class section/term whose later include:{}
 * joins would leak that tenant's PII. This mirrors grades-tenant-guard's
 * scopeGradesToCaller / assertGradeRefsToCaller pattern.
 *
 * 1. Resolves the caller's tenant from their profile (ignoring the body).
 * 2. Confirms every referenced subject / class section / term belongs to it.
 *
 * Throws TENANT_NOT_FOUND (404) when the caller has no tenant context, and
 * AUTH_TENANT_MISMATCH (403) when any referenced FK is outside the tenant.
 *
 * Returns the resolved caller tenant id and the resolved class_section_id (the
 * grades DTO aliases it as `class_id`); callers MUST stamp the returned
 * tenantId rather than the client-supplied value.
 */
export async function scopeAssessmentToCaller(
  prisma: PrismaService,
  userId: string,
  refs: {
    subject_id?: string | null;
    class_section_id?: string | null;
    class_id?: string | null;
    term_id?: string | null;
  },
): Promise<{ tenantId: string; classSectionId: string | null | undefined }> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'No tenant context for the current user',
      { userId },
    );
  }
  const tenantId = profile.tenant_id;
  const classSectionId = refs.class_section_id ?? refs.class_id;

  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('class section', classSectionId, (id) =>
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

  return { tenantId, classSectionId };
}

/**
 * R10-05: Tenant guard for the assessment UPDATE path.
 *
 * create() resolves the caller tenant from their profile and FK-validates every
 * reference via scopeAssessmentToCaller, but update() only re-points an already
 * tenant-verified assessment row. Re-pointing subject_id/class_section_id at a
 * foreign tenant's id is the SAME cross-tenant FK hole — the later
 * include:{subjects,classes} join would render tenant B's subject name/code and
 * class name. The caller's tenant is already trusted here (the row was confirmed
 * to belong to it), so validate the incoming FKs against that resolved tenantId
 * before the write, throwing AUTH_TENANT_MISMATCH (403) on a foreign reference.
 */
export async function assertAssessmentRefsInTenant(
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
  // R16-03: the grades/ update path also re-points term_id (the assessments/
  // create path validates term via scopeAssessmentToCaller). Validate it here so
  // a foreign term_id can't be attached and leaked via the list join's terms:{}.
  await assertRefOwned('term', refs.term_id, (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

/**
 * Idempotency dedup for the assessment CREATE paths.
 *
 * Both create paths (assessments/ and grades/assessments/) re-create a duplicate
 * assessment on a client double-submit — the clients send no X-Idempotency-Key,
 * so the inert global IdempotencyInterceptor cannot cover it. Look up an existing
 * row by the natural key (tenant_id, name, subject_id, class_section_id, term_id)
 * and let the caller return it instead of inserting a duplicate. Nullable FKs are
 * matched as null so a same-named assessment with no subject/term still dedups.
 *
 * FOLLOWUP(owner migration): a partial unique index on that natural key makes
 * this atomic (closes the read-then-create TOCTOU under concurrent submits).
 */
export function findDuplicateAssessment(
  prisma: PrismaService,
  key: {
    tenantId: string;
    name: string;
    subject_id?: string | null;
    class_section_id?: string | null;
    term_id?: string | null;
  },
): Promise<{ id: string } | null> {
  return prisma.assessments.findFirst({
    where: {
      tenant_id: key.tenantId,
      name: key.name,
      subject_id: key.subject_id ?? null,
      class_section_id: key.class_section_id ?? null,
      term_id: key.term_id ?? null,
    },
    select: { id: true },
  });
}

/**
 * Idempotent create for the grades/assessments path: returns the existing row
 * (via findDuplicateAssessment) on a double-submit, else inserts a new one. Kept
 * out of the service to stay under the 200-line service limit.
 */
export async function dedupeOrCreateAssessment(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string | null | undefined,
  data: {
    name: string;
    type?: string | null;
    weight?: number | null;
    max_marks?: number | null;
    due_date?: string | null;
    status?: string | null;
    subject_id?: string | null;
    term_id?: string | null;
  },
) {
  const dup = await findDuplicateAssessment(prisma, {
    tenantId,
    name: data.name,
    subject_id: data.subject_id,
    class_section_id: classSectionId,
    term_id: data.term_id,
  });
  if (dup) {
    return prisma.assessments.findFirst({
      where: { id: dup.id, tenant_id: tenantId },
    });
  }
  return prisma.assessments.create({
    data: {
      tenant_id: tenantId,
      name: data.name,
      type: data.type ?? 'exam',
      weight: data.weight,
      max_marks: data.max_marks ?? undefined,
      due_date: data.due_date ? new Date(data.due_date) : null,
      // Privilege-escalation guard (sibling parity with assessments.service):
      // clamp the client status to a non-privileged initial state so a plain
      // teacher cannot create directly into verified/released and bypass the
      // role-gated HOD/exam-officer approval chain.
      status: clampCreateAssessmentStatus(data.status),
      is_published: clampCreateAssessmentStatus(data.status) === 'published',
      subject_id: data.subject_id,
      class_section_id: classSectionId,
      term_id: data.term_id,
      updated_at: new Date(),
    },
  });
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
