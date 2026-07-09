import { Throttle } from '@nestjs/throttler';
import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

// Type-safe string extraction: returns fallback if not a string.
function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads + file generation) — tighter than the
// global tier so a single client cannot monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportController {
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  // Get students data as JSON (for frontend data fetching)
  @Get('students/json')
  @ApiOperation({ summary: 'Get students data as JSON' })
  async getStudentsJson(@Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    const { data: students, error } = await this.supabase
      .getClient()
      .from('students')
      .select(
        `
        admission_number,
        first_name,
        last_name,
        current_status,
        profiles:profiles!students_profile_id_fkey(full_name, email, phone, date_of_birth, gender),
        student_enrollments(
          status,
          enrollment_date,
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name)
        )
      `,
      )
      .eq('tenant_id', tenantId)
      .is('deleted_at', null);

    if (error) {
      throw error;
    }

    return (students || []).map((s: Record<string, unknown>) => {
      const profiles = s.profiles as Record<string, unknown> | undefined;
      const enrollments = s.student_enrollments as
        | Array<Record<string, unknown>>
        | undefined;
      const enrollment = enrollments?.find((e) => e.status === 'enrolled');
      const gradeLevels = enrollment?.grade_levels as
        | Record<string, unknown>
        | undefined;

      return {
        admission_number: s.admission_number,
        full_name:
          profiles?.full_name ||
          `${asString(s.first_name)} ${asString(s.last_name)}`.trim(),
        email: profiles?.email || null,
        phone: profiles?.phone || null,
        date_of_birth: profiles?.date_of_birth || null,
        gender: profiles?.gender || null,
        status: s.current_status,
        grade_level: gradeLevels?.name || 'N/A',
        enrollment_date: enrollment?.enrollment_date || null,
      };
    });
  }

  // Get staff data as JSON (for frontend data fetching)
  @Get('staff/json')
  @ApiOperation({ summary: 'Get staff data as JSON' })
  async getStaffJson(@Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    const client = this.supabase.getClient();
    const { data: staff, error } = await client
      .from('staff')
      // The column is staff_number (not employee_number), and user_roles is not
      // a PostgREST relation on staff (it keys on user_id) — the old select
      // 500'd on both. Select user_id and resolve roles separately below.
      .select(
        `
        staff_number,
        hire_date,
        user_id,
        profiles:profiles!staff_profile_id_fkey(full_name, email, phone)
      `,
      )
      .eq('tenant_id', tenantId)
      // Honor the soft-delete invariant: terminated/removed staff are
      // soft-deleted everywhere else (staff-core-crud.service.ts filters
      // deleted_at:null on every read), so the export feed must too — otherwise
      // it surfaces terminated staff PII. The service-role key bypasses RLS, so
      // this filter is the only guard (mirrors getStudentsJson above).
      .is('deleted_at', null);

    if (error) {
      throw error;
    }

    // Resolve each staff member's role via user_roles (keyed on user_id).
    const staffRows = (staff || []) as Record<string, unknown>[];
    const userIds = staffRows
      .map((s) => s.user_id as string | null)
      .filter((id): id is string => !!id);
    const roleByUser = new Map<string, string>();
    if (userIds.length) {
      const { data: roleRows } = await client
        .from('user_roles')
        .select('user_id, role')
        .eq('tenant_id', tenantId)
        .in('user_id', userIds);
      for (const r of (roleRows || []) as Record<string, unknown>[]) {
        const uid = r.user_id as string;
        if (!roleByUser.has(uid)) roleByUser.set(uid, r.role as string);
      }
    }

    return staffRows.map((s) => {
      const profiles = s.profiles as Record<string, unknown> | undefined;
      return {
        full_name: profiles?.full_name || null,
        email: profiles?.email || null,
        phone: profiles?.phone || null,
        staff_number: s.staff_number,
        hire_date: s.hire_date || null,
        role: roleByUser.get(s.user_id as string) || 'N/A',
      };
    });
  }
}
