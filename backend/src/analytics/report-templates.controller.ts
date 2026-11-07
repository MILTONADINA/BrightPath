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
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { ReportTemplatesService } from './report-templates.service';
import { AnalyticsPageQueryDto } from './dto/analytics-page-query.dto';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

class ReportTemplateBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  report_type?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  query_config?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  visualization_config?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;
}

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
  @ApiResponse({ status: 200, description: 'Page of report templates' })
  @ApiResponse({ status: 400, description: 'Invalid limit or cursor' })
  getReportTemplates(
    @Query() query: AnalyticsPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(this.tenantWide(req), query);
  }

  @Post('templates')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Create a saved report template' })
  createReportTemplate(
    @Body() dto: ReportTemplateBodyDto,
    @CurrentUser() user: { sub: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.create(this.tenantWide(req), user.sub, dto);
  }

  @Patch('templates/:id')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Update a saved report template' })
  @ApiParam({ name: 'id', format: 'uuid' })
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
  deleteReportTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.remove(this.tenantWide(req), id);
  }
}
