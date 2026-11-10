import { Throttle } from '@nestjs/throttler';
import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  loadStaffExportJson,
  loadStudentExportJson,
} from './export-json.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyExportDisabledGuard } from './legacy-export-disabled.guard';

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads) — tighter than global so one client can't monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('export')
@UseGuards(LegacyExportDisabledGuard, SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportController {
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('students/json')
  @ApiOperation({ summary: 'Get students data as JSON' })
  getStudentsJson(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return loadStudentExportJson(
      this.supabase.getClient(),
      tenantId,
      req.authorizedRoleRows,
    );
  }

  // Get staff data as JSON (for frontend data fetching)
  @Get('staff/json')
  @ApiOperation({ summary: 'Get staff data as JSON' })
  getStaffJson(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return loadStaffExportJson(
      this.supabase.getClient(),
      tenantId,
      req.authorizedRoleRows,
    );
  }
}
