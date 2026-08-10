import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { ReportTemplatesService } from './report-templates.service';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';

class ReportTemplateBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  report_type?: string;

  @IsOptional()
  @IsObject()
  query_config?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  visualization_config?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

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

  @Get('templates')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'List saved report templates for the tenant' })
  @ApiResponse({ status: 200, description: 'List of report templates' })
  getReportTemplates(@CurrentUser() user: { sub: string }) {
    return this.service.list(user.sub);
  }

  @Post('templates')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Create a saved report template' })
  createReportTemplate(
    @Body() dto: ReportTemplateBodyDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.create(user.sub, dto);
  }

  @Patch('templates/:id')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Update a saved report template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateReportTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportTemplateBodyDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.update(user.sub, id, dto);
  }

  @Delete('templates/:id')
  @Roles(...TPL_ROLES)
  @ApiOperation({ summary: 'Delete a saved report template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteReportTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.remove(user.sub, id);
  }
}
