import { ForbiddenException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

function exportScope(rows: readonly ActorRoleRow[] | undefined) {
  if (!rows?.length) {
    throw new ForbiddenException('Export organization scope is required');
  }
  return scopeFromRoleRows(rows);
}

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

/** Load student PII only from schools authorized by this route's role rows. */
export async function loadStudentExportJson(
  client: SupabaseClient,
  tenantId: string,
  authorizedRoleRows: readonly ActorRoleRow[] | undefined,
) {
  const scope = exportScope(authorizedRoleRows);
  let query = client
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
    .eq('tenant_id', tenantId);
  if (!scope.tenantWide) {
    query = query.in('organization_id', scope.organizationIds);
  }
  const { data: students, error } = await query.is('deleted_at', null);
  if (error) throw error;

  return (students || []).map((s: Record<string, unknown>) => {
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
}

/** Load staff PII and project only roles effective in each staff school. */
export async function loadStaffExportJson(
  client: SupabaseClient,
  tenantId: string,
  authorizedRoleRows: readonly ActorRoleRow[] | undefined,
) {
  const scope = exportScope(authorizedRoleRows);
  let query = client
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
    .eq('tenant_id', tenantId);
  if (!scope.tenantWide) {
    query = query.in('organization_id', scope.organizationIds);
  }
  const { data: staff, error } = await query.is('deleted_at', null);
  if (error) throw error;

  const staffRows = (staff || []) as Record<string, unknown>[];
  const userIds = staffRows
    .map((row) => row.user_id as string | null)
    .filter((id): id is string => !!id);
  const roleRows: Record<string, unknown>[] = [];
  if (userIds.length) {
    const result = await client
      .from('user_roles')
      .select('user_id, role, organization_id')
      .eq('tenant_id', tenantId)
      .in('user_id', userIds);
    if (result.error) throw result.error;
    roleRows.push(...((result.data || []) as Record<string, unknown>[]));
  }

  return staffRows.map((staffRow) => {
    const profiles = staffRow.profiles as Record<string, unknown> | undefined;
    const organizationId = staffRow.organization_id as string | undefined;
    const role = roleRows.find(
      (row) =>
        row.user_id === staffRow.user_id &&
        (row.organization_id == null || row.organization_id === organizationId),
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
}
