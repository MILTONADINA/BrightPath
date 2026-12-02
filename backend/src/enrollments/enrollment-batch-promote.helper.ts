import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import {
  partitionPromotable,
  markAllAlreadyPromoted,
  markUnclaimed,
} from './enrollment-promotion-partition';
import { writePromotedEnrollments } from './enrollment-promotion-writer';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { excludeTargetSectionEnrollments } from './enrollment-promotion-target-guard';
import { assertPromotionTargetInTenant } from './enrollment-promotion-fk-guard';
import {
  alreadyActiveResults,
  partitionAlreadyActiveInYear,
} from './enrollment-active-year-guard';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';
import {
  reportConflicted,
  resolvePromotionSource,
} from './enrollment-promotion-source.helper';
import {
  permittedPromotionStudentIds,
  prerequisiteRefusedResults,
} from './enrollment-promotion-prerequisite.helper';

// batchPromote body, extracted from EnrollmentsPromotionsService to keep the
// service under the 200-line cap. The claim and write sequence is unchanged;
// the source completions and new target rows are audited on the same
// transaction client (INV-VERIFY-068) inside writePromotedEnrollments.
export async function batchPromoteEnrollments(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  enrollmentIds: string[],
  toClassSectionId: string,
  toGradeLevelId: string,
  academicYearId: string,
  actorId: string | null,
  sourceAcademicYearId?: string,
) {
  if (enrollmentIds.length === 0) return [];
  await assertPromotionTargetInTenant(
    prisma,
    tenantId,
    toClassSectionId,
    toGradeLevelId,
    academicYearId,
  );
  // enrollments-8: refuse an undeterminable source BEFORE anything is read or
  // written (typed 400; the explicit id of another tenant is a 404).
  const source = await resolvePromotionSource(
    prisma,
    tenantId,
    academicYearId,
    toClassSectionId,
    sourceAcademicYearId,
  );
  // Tenant-local @db.Date, resolved once before the tx (see promote()).
  const enrollmentDate = new Date(
    await resolveTenantLocalDate(prisma, tenantId),
  );
  return runEnrollmentSerializableTransaction(prisma, async (tx) => {
    const existingEnrollments = await tx.student_enrollments.findMany({
      // prisma-scan-allow-unbounded: bounded by the caller-supplied id list;
      // batch promotion must process EVERY requested id (no silent cap — see
      // enrollments.service.spec "without a take cap").
      where: {
        deleted_at: null,
        id: { in: enrollmentIds },
        tenant_id: tenantId,
        academic_year_id: source.sourceYearId,
        students: {
          is: { tenant_id: tenantId, organization_id: source.organizationId },
        },
      },
    });
    // not-found + not-enrolled rows seed the envelope; only eligible written.
    const { eligible, results } = partitionPromotable(
      enrollmentIds,
      existingEnrollments,
    );
    await reportConflicted(tx, tenantId, results);
    const validEnrollments = excludeTargetSectionEnrollments(
      eligible,
      toClassSectionId,
      results,
    );
    if (validEnrollments.length === 0) return results;
    // PROFILE-R2 3b: the prerequisite gate runs BEFORE the claim, so a learner
    // whose status does not permit a membership keeps the source row enrolled.
    const permitted = await permittedPromotionStudentIds(
      tx,
      tenantId,
      source.organizationId,
      validEnrollments.map((e) => e.student_id),
      academicYearId,
    );
    const refused = validEnrollments.filter(
      (e) => !permitted.has(e.student_id),
    );
    results.push(...prerequisiteRefusedResults(refused));
    const permittedEnrollments = validEnrollments.filter((e) =>
      permitted.has(e.student_id),
    );
    if (permittedEnrollments.length === 0) return results;
    // INV-CONC-017: refuse already-active students BEFORE the claim, so their
    // source row is never completed without a promoted_to link.
    const { free, blocked } = await partitionAlreadyActiveInYear(
      tx,
      tenantId,
      { academicYearId, toClassSectionId },
      permittedEnrollments,
    );
    results.push(...alreadyActiveResults(blocked));
    if (free.length === 0) return results;
    const validIds = free.map((e) => e.id);
    // TOCTOU: claim the source rows atomically FIRST (enrolled→completed only
    // while still 'enrolled'). A concurrent / replayed batchPromote that
    // already completed them returns zero rows, so we bail before createMany
    // instead of inserting duplicate target enrollments. Mirrors promote().
    // Returning exact rows also prevents a partial claim from promoting an id
    // that a concurrent complete/transfer workflow transitioned first.
    const claimed = await tx.student_enrollments.updateManyAndReturn({
      where: {
        id: { in: validIds },
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
      },
      data: { status: 'completed', completion_date: enrollmentDate },
      select: { id: true, student_id: true, tenant_id: true },
    });
    if (claimed.length === 0) {
      results.push(...markAllAlreadyPromoted(free));
      return results;
    }
    // Claim won (>=1 row): create the target rows for the claimed subset,
    // dedupe partial-overlap students, wire back-links, emit per-item results.
    const claimedIds = new Set(claimed.map((e) => e.id));
    results.push(...markUnclaimed(free, claimedIds));
    results.push(
      ...(await writePromotedEnrollments(
        tx,
        tenantId,
        claimed,
        { toClassSectionId, toGradeLevelId, academicYearId },
        enrollmentDate,
        audit,
        actorId,
      )),
    );
    return results;
  });
}
