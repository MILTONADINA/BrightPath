import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiHeader,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { ReportTemplatesService } from './report-templates.service';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { ReportTemplateBodyDto } from './dto/report-template-body.dto';
import { AnalyticsPageQueryDto } from './dto/analytics-page-query.dto';
import {
  ReportTemplateItemDto,
  ReportTemplatePageDto,
  SuccessDto,
} from './dto/analytics-page-response.dto';
import { requireIdempotencyKey } from './idempotency-key.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

const TPL_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.SCHOOL_ADMIN,
  UserRole.FINANCE,
] as const;

@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@Controller('reports')
@UseGuards(SupabaseGuard, RolesGuard, FeatureEntitlementGuard)
@RequireEntitlement('custom_reports')
export class ReportTemplatesController {
  constructor(private readonly service: ReportTemplatesService) {}

  private tenantWide(req: RoleScopedRequest): string | undefined {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for report templates',
    );
    return req.user.tenant_id;
  }

  @Get('templates')
  @Roles(...TPL_ROLES)
  @ApiOperation({
    summary: 'List saved report templates (keyset {data, meta})',
  })
  @ApiResponse({
    status: 200,
    description: 'Page of report templates',
    type: ReportTemplatePageDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid limit or cursor' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  getReportTemplates(
    @Query() query: AnalyticsPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(this.tenantWide(req), query);
  }

  @Post('templates')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Create a saved report template' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-chosen key; a retry with the same key replays',
  })
  @ApiResponse({
    status: 201,
    description: 'The created template',
    type: ReportTemplateItemDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid body or Idempotency-Key' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @ApiResponse({ status: 409, description: 'Idempotency-Key in use' })
  createReportTemplate(
    @Body() dto: ReportTemplateBodyDto,
    @CurrentUser() user: { sub: string },
    @Req() req: RoleScopedRequest,
  ) {
    requireIdempotencyKey(req.headers);
    return this.service.create(this.tenantWide(req), user.sub, dto);
  }

  @Patch('templates/:id')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Update a saved report template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'The updated template',
    type: ReportTemplateItemDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid id or body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @ApiResponse({ status: 404, description: 'Report template not found' })
  updateReportTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportTemplateBodyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.update(this.tenantWide(req), id, dto);
  }

  @Delete('templates/:id')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Delete a saved report template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Deleted', type: SuccessDto })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @ApiResponse({ status: 404, description: 'Report template not found' })
  deleteReportTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.remove(this.tenantWide(req), id);
  }
}
