import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

/**
 * Shape the portal expects for a saved report template
 * (apps/portal/src/lib/api/reports.ts `ReportTemplate`).
 */
export interface ReportTemplate {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  report_type: 'finance' | 'academic' | 'attendance' | 'enrollment' | 'custom';
  query_config: unknown;
  visualization_config: unknown;
  filters: unknown;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@Controller('reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportTemplatesController {
  @Get('templates')
  @ApiOperation({ summary: 'List saved report templates for the tenant' })
  @ApiResponse({ status: 200, description: 'List of report templates' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.FINANCE,
  )
  getReportTemplates(
    @CurrentUser() _user: { userId: string },
  ): ReportTemplate[] {
    // No report_templates table backs this feature yet. Return a well-formed
    // empty list so the Report Templates Manager renders its empty state.
    return [];
  }
}
