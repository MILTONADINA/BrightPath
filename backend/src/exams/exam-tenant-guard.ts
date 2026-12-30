import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examEntryScopeWhere,
  examPersonScopeWhere,
  examSessionScopeWhere,
} from './exams-scope.helper';

/**
 * R12-01/02/03 tenant guard for the session-scoped exam write paths in
 * ExamsSessionsService.
 *
 * createSession / createTimetableEntry / assignInvigilator all stamp the new
 * row's tenant_id from the caller JWT but write CLIENT-supplied FKs
 * (academic_year_id, exam_session_id, subject_id, exam_timetable_entry_id,
 * staff_id). Prisma bypasses RLS and the DB FK constraint only requires the
 * referenced row to exist in SOME tenant, so without these checks a tenant-A
 * EXAM_OFFICER could attach an in-tenant row (tenant A) to tenant-B's exam
 * session / timetable entry / subject / staff. The read paths
 * (getTimetable -> include:{subjects,grade_levels}, getInvigilatorAssignments
 * -> include:{staff:{users}}) then leak the foreign tenant's subject names and
 * staff PII. Mirrors assessment-tenant-guard.scopeAssessmentToCaller and
 * timetable-entry-tenant-guard.assertTimetableEntryFksInTenant.
 *
 * NB: academic_years / exam_sessions / exam_timetable_entries / subjects carry
 * no deleted_at column, so only staff (staff_id) carries the soft-delete
 * predicate. Every check 404s (NotFoundException) on the first foreign id.
 */
async function assertOwned(
  id: string | null | undefined,
  message: string,
  lookup: (id: string) => Promise<{ id: string } | null>,
): Promise<void> {
  if (!id) return;
  const owned = await lookup(id);
  if (!owned) throw new NotFoundException(message);
}

/** Validate the optional academic_year_id on exam-session create (R12-03). */
export async function assertSessionRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: { academic_year_id?: string | null; term_id?: string | null },
): Promise<void> {
  await assertOwned(refs.academic_year_id, 'Academic year not found', (id) =>
    prisma.academic_years.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertOwned(refs.term_id, 'Term not found', (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

/**
 * Validate the required exam_session_id and optional subject_id on
 * exam-timetable-entry create (R12-02).
 */
export async function assertTimetableEntryRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: { exam_session_id?: string | null; subject_id?: string | null },
  scope: ActorOrganizationScope,
): Promise<void> {
  await assertOwned(refs.exam_session_id, 'Exam session not found', (id) =>
    prisma.exam_sessions.findFirst({
      where: { id, tenant_id: tenantId, ...examSessionScopeWhere(scope) },
      select: { id: true },
    }),
  );
  await assertOwned(refs.subject_id, 'Subject not found', (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

/**
 * Validate the required exam_timetable_entry_id and staff_id on invigilator
 * assignment (R12-01).
 */
export async function assertInvigilatorRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: { exam_timetable_entry_id?: string | null; staff_id?: string | null },
  scope: ActorOrganizationScope,
): Promise<void> {
  await assertOwned(
    refs.exam_timetable_entry_id,
    'Exam timetable entry not found',
    (id) =>
      prisma.exam_timetable_entries.findFirst({
        where: { id, tenant_id: tenantId, ...examEntryScopeWhere(scope) },
        select: { id: true },
      }),
  );
  await assertOwned(refs.staff_id, 'Staff member not found', (id) =>
    prisma.staff.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...examPersonScopeWhere(scope),
      },
      select: { id: true },
    }),
  );
}
