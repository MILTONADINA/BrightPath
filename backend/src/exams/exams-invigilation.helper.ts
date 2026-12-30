import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examEntryScopeWhere,
  examPersonScopeWhere,
  requireScopedExamEntry,
  requireScopedExamSession,
  requireScopedExamStaff,
} from './exams-scope.helper';
import { assertInvigilatorRefsInTenant } from './exam-tenant-guard';
import { STAFF_IDENTITY_SELECT } from '../timetable/staff-identity-select';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

/** Invigilator persistence, split out of ExamsSessionsService (god-file cap). */
export async function assignInvigilatorForTenant(
  prisma: PrismaService,
  data: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: string;
    notes?: string;
    tenant_id: string;
  },
  scope: ActorOrganizationScope,
) {
  // R12-01: validate the client-supplied exam_timetable_entry_id and staff_id
  // belong to the caller's tenant (stamped on the body) before the write, so
  // an invigilator row cannot be attached to a foreign tenant's timetable /
  // staff (whose name later leaks via getInvigilatorAssignments' staff join).
  await assertInvigilatorRefsInTenant(
    prisma,
    data.tenant_id,
    {
      exam_timetable_entry_id: data.exam_timetable_entry_id,
      staff_id: data.staff_id,
    },
    scope,
  );
  return prisma.invigilator_assignments.create({
    data: {
      exam_timetable_entry_id: data.exam_timetable_entry_id,
      staff_id: data.staff_id,
      room: data.room,
      role: data.role || 'invigilator',
      notes: data.notes,
      tenant_id: data.tenant_id,
    },
  });
}

export async function getInvigilatorAssignmentsForEntry(
  prisma: PrismaService,
  entryId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  await requireScopedExamEntry(prisma, entryId, tenantId, scope);
  return prisma.invigilator_assignments.findMany({
    where: {
      exam_timetable_entry_id: entryId,
      tenant_id: tenantId,
      exam_timetable_entries: examEntryScopeWhere(scope),
      staff: {
        tenant_id: tenantId,
        deleted_at: null,
        ...examPersonScopeWhere(scope),
      },
    },
    take: 100,
    // SECURITY: clamp the embedded staff row to the identity fields the
    // invigilator UI renders. A bare `include` leaked the FULL staff row
    // (salary/bank_*/national_id/tax_pin/nssf/nhif/date_of_birth/address)
    // to TEACHER/exam-officer callers — PII the dedicated staff endpoints
    // restrict. STAFF_IDENTITY_SELECT projects only id/staff_number/
    // designation + profiles.full_name.
    include: { staff: { select: STAFF_IDENTITY_SELECT } },
  });
}

export async function getStaffScheduleForTenant(
  prisma: PrismaService,
  staffId: string,
  examSessionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  await requireScopedExamStaff(prisma, staffId, tenantId, scope);
  await requireScopedExamSession(prisma, examSessionId, tenantId, scope);
  return prisma.invigilator_assignments.findMany({
    where: {
      staff_id: staffId,
      tenant_id: tenantId,
      exam_timetable_entries: {
        exam_session_id: examSessionId,
        ...examEntryScopeWhere(scope),
      },
    },
    take: 100,
    include: {
      exam_timetable_entries: {
        include: {
          subjects: { select: SUBJECT_APPLIED_SELECT },
          exam_sessions: true,
        },
      },
    },
    orderBy: { exam_timetable_entries: { exam_date: 'asc' } },
  });
}
