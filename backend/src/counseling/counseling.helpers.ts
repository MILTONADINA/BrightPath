import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

export type SessionRow = Prisma.counseling_sessionsGetPayload<
  Record<string, never>
>;
export type WelfareRow = Prisma.welfare_recordsGetPayload<
  Record<string, never>
>;

/** Minimal student identity surfaced alongside counseling/welfare rows. */
export interface StudentName {
  first_name: string;
  last_name: string | null;
  admission_number: string;
}

/** Parse a YYYY-MM-DD (or full ISO) string into a UTC midnight Date. */
export function toDateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`);
}

/** Parse HH:mm or HH:mm:ss into a 1970-epoch Date for a @db.Time column. */
export function toTime(value: string): Date {
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  return new Date(`1970-01-01T${full.slice(0, 8)}Z`);
}

/**
 * Fetch the {first_name, last_name, admission_number} for a set of students,
 * tenant-scoped, returned as a lookup map. Empty input short-circuits.
 */
export async function fetchStudentNames(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
): Promise<Map<string, StudentName>> {
  const ids = [...new Set(studentIds.filter(Boolean))];
  if (ids.length === 0) return new Map();
  const rows = await prisma.students.findMany({
    where: { tenant_id: tenantId, id: { in: ids }, deleted_at: null },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
    },
    take: ids.length, // bounded by the in-list (one parent page, <=100)
  });
  return new Map(
    rows.map((r) => [
      r.id,
      {
        first_name: r.first_name,
        last_name: r.last_name,
        admission_number: r.admission_number,
      },
    ]),
  );
}

/** Assert a session exists within the tenant, or throw 404. */
export async function assertSessionExists(
  prisma: PrismaService,
  tenantId: string,
  id: string,
): Promise<void> {
  const found = await prisma.counseling_sessions.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Counseling session ${id} not found`);
}

/**
 * Assert the student belongs to the caller's tenant before writing a record
 * against it. Prevents creating a counseling/welfare row that references another
 * tenant's student (the FK alone would not catch a cross-tenant id) and yields a
 * uniform 404 for both missing and foreign ids (no cross-tenant existence oracle).
 */
export async function assertStudentInTenant(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
): Promise<void> {
  const found = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Student ${studentId} not found`);
}

/**
 * INV-TENANCY-013: `assertStudentInTenant` plus the caller's school predicate.
 * `scope` is required and has no tenant-only fallback - a separate function,
 * not an optional argument, so a school-scoped caller cannot drop the school
 * predicate by omitting it.
 */
export async function assertStudentInSchoolScope(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<void> {
  const found = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Student ${studentId} not found`);
}

/**
 * Assert a client-supplied counselor (staff) id belongs to the caller's tenant
 * before writing it onto a counseling session. `counseling_sessions.counselor_id`
 * is an FK to the GLOBAL staff table and the Prisma DB role bypasses RLS, so a
 * raw write would otherwise silently bind a session to another tenant's staff.
 * Returns early on a falsy id (the column is nullable). Yields a uniform 404 for
 * both missing and foreign ids (no cross-tenant existence oracle).
 */
export async function assertStaffInTenant(
  prisma: PrismaService,
  tenantId: string,
  staffId?: string | null,
): Promise<void> {
  if (!staffId) return;
  const found = await prisma.staff.findFirst({
    where: { id: staffId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Staff member not found');
}

/**
 * Assert an attending USER belongs to the caller's tenant. `attended_by`
 * (clinic visits) is a client FK to `users` (profile.id === auth user id) —
 * the portal sends the authenticated profile.id, NOT a staff id, so validating
 * it against the `staff` table (a different id space) 404'd every visit.
 * No-op when unset (optional field); tenant-scoped against foreign ids.
 */
export async function assertProfileInTenant(
  prisma: PrismaService,
  tenantId: string,
  profileId?: string | null,
): Promise<void> {
  if (!profileId) return;
  const found = await prisma.profiles.findFirst({
    where: { id: profileId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('User not found');
}

/** Load a single session's student and return the normalised response shape. */
export async function composeSession(prisma: PrismaService, row: SessionRow) {
  const map = await fetchStudentNames(prisma, row.tenant_id, [row.student_id]);
  return toSessionResponse(row, map.get(row.student_id) ?? null);
}

/**
 * Normalise a counseling_sessions row into the JSON shape the portal consumes.
 * Emits both vocabularies so the lean (date/type/summary) and rich
 * (session_date/session_type) clients are simultaneously satisfied.
 */
export function toSessionResponse(
  row: SessionRow,
  student: StudentName | null,
) {
  const dateStr = row.session_date.toISOString().slice(0, 10);
  const timeStr = row.session_time?.toISOString().slice(11, 19) ?? null;
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    student_id: row.student_id,
    counselor_id: row.counselor_id,
    session_date: dateStr,
    session_time: timeStr,
    // Combined ISO datetime the lean portal client formats directly.
    date: `${dateStr}T${timeStr ?? '00:00:00'}Z`,
    session_type: row.session_type,
    type: row.session_type,
    duration_minutes: row.duration_minutes,
    reason: row.reason,
    summary: row.reason,
    notes: row.notes,
    recommendations: row.recommendations,
    follow_up_required: row.follow_up_required,
    follow_up_date: row.follow_up_date?.toISOString().slice(0, 10) ?? null,
    status: row.status,
    parent_notified: row.parent_notified,
    confidential: row.confidential,
    is_confidential: row.confidential,
    student: student ?? null,
    created_at: row.created_at?.toISOString() ?? null,
    updated_at: row.updated_at?.toISOString() ?? null,
  };
}

/** Normalise a welfare_records row into the portal's WelfareRecord shape. */
export function toWelfareResponse(
  row: WelfareRow,
  student: StudentName | null,
) {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    student_id: row.student_id,
    category: row.category,
    severity: row.severity,
    description: row.description,
    status: row.status,
    reported_by: row.reported_by,
    reported_at: row.reported_at?.toISOString() ?? null,
    resolved_at: row.resolved_at?.toISOString() ?? null,
    resolved_by: row.resolved_by,
    student: student ?? null,
    created_at: row.created_at?.toISOString() ?? null,
    updated_at: row.updated_at?.toISOString() ?? null,
  };
}
