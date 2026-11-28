import type { SupabaseClient } from '@supabase/supabase-js';
import type { ExportCompleteness } from '../common/graph-provider-data-exchange-policy-helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { fetchPagesWithCompleteness } from './export-lifecycle.helper';

/** Rows plus the FR-006 completeness declaration the controller turns into metadata. */
export interface ExportJsonResult {
  rows: Record<string, unknown>[];
  completeness: ExportCompleteness;
}

const ROLE_LOOKUP_CHUNK = 500;

/** The page error as thrown: a PostgrestError is already an Error. */
function asThrowable(error: { message: string }): Error {
  return error instanceof Error ? error : new Error(error.message);
}

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

/**
 * Load student rows only from the ONE school the export lifecycle resolved
 * (explicit tenant + school predicates; the service role bypasses RLS), paged
 * to completeness with a partial declaration at the ceiling.
 */
export async function loadStudentExportJson(
  client: SupabaseClient,
  tenantId: string,
  organizationId: string,
): Promise<ExportJsonResult> {
  const result = await fetchPagesWithCompleteness<Record<string, unknown>>(
    (from, to) =>
      client
        .from('students')
        .select(
          `
        admission_number,
        first_name,
        last_name,
        date_of_birth,
        current_status,
        profiles:profiles!students_profile_id_fkey(full_name, email, phone, gender),
        student_enrollments(
          status,
          deleted_at,
          enrollment_date,
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name)
        )
      `,
        )
        .eq('tenant_id', tenantId)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('id', { ascending: true })
        .range(from, to),
  );
  if (result.error) throw asThrowable(result.error);

  const rows = (result.data || []).map((s: Record<string, unknown>) => {
    const profiles = s.profiles as Record<string, unknown> | undefined;
    const enrollments = s.student_enrollments as
      Array<Record<string, unknown>> | undefined;
    const enrollment = enrollments?.find(
      (e) => !e.deleted_at && ENROLLED_STATUSES.includes(e.status as string),
    );
    const gradeLevels = enrollment?.grade_levels as
      Record<string, unknown> | undefined;
    return {
      admission_number: s.admission_number,
      full_name:
        profiles?.full_name ||
        `${asString(s.first_name)} ${asString(s.last_name)}`.trim(),
      email: profiles?.email || null,
      phone: profiles?.phone || null,
      date_of_birth: s.date_of_birth || null,
      gender: profiles?.gender || null,
      status: s.current_status,
      grade_level: gradeLevels?.name || 'N/A',
      enrollment_date: enrollment?.enrollment_date || null,
    };
  });
  return { rows, completeness: result.completeness };
}

/** Load staff of the lifecycle-resolved school and project only roles effective there. */
export async function loadStaffExportJson(
  client: SupabaseClient,
  tenantId: string,
  organizationId: string,
): Promise<ExportJsonResult> {
  const result = await fetchPagesWithCompleteness<Record<string, unknown>>(
    (from, to) =>
      client
        .from('staff')
        .select(
          `
        staff_number,
        hire_date,
        user_id,
        organization_id,
        profiles:profiles!staff_profile_id_fkey(full_name, email, phone)
      `,
        )
        .eq('tenant_id', tenantId)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('id', { ascending: true })
        .range(from, to),
  );
  if (result.error) throw asThrowable(result.error);

  const staffRows = result.data || [];
  const userIds = staffRows
    .map((row) => row.user_id as string | null)
    .filter((id): id is string => !!id);
  const roleRows: Record<string, unknown>[] = [];
  for (let i = 0; i < userIds.length; i += ROLE_LOOKUP_CHUNK) {
    const roles = await client
      .from('user_roles')
      .select('user_id, role, organization_id')
      .eq('tenant_id', tenantId)
      .in('user_id', userIds.slice(i, i + ROLE_LOOKUP_CHUNK));
    if (roles.error) throw roles.error;
    roleRows.push(...((roles.data || []) as Record<string, unknown>[]));
  }

  const rows = staffRows.map((staffRow) => {
    const profiles = staffRow.profiles as Record<string, unknown> | undefined;
    const staffOrganizationId = staffRow.organization_id as string | undefined;
    const role = roleRows.find(
      (row) =>
        row.user_id === staffRow.user_id &&
        (row.organization_id == null ||
          row.organization_id === staffOrganizationId),
    );
    return {
      full_name: profiles?.full_name || null,
      email: profiles?.email || null,
      phone: profiles?.phone || null,
      staff_number: staffRow.staff_number,
      hire_date: staffRow.hire_date || null,
      role: (role?.role as string | undefined) || 'N/A',
    };
  });
  return { rows, completeness: result.completeness };
}
