import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CrossTenantResourceTarget } from '../../auth/cross-tenant-resource-target.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { PlatformTenantLifecycle } from '../platform-tenant-lifecycle.decorator';
import {
  CreateCustomReportDto,
  CustomReportDto,
  CustomReportListDto,
  CustomReportPageQueryDto,
  CustomReportRunDto,
} from './custom-report.dto';
import { PlatformCustomReportsService } from './platform-custom-reports.service';

/**
 * FR-022 to FR-024: platform control plane. A live platform-operator grant read
 * from the grant store AND the platform role (the platform convention of
 * PlatformTenantLifecycle); the label alone is refused.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@Controller('platform/custom-reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformCustomReportsController {
  constructor(private readonly reports: PlatformCustomReportsService) {}

  @Get()
  @PlatformTenantLifecycle()
  @ApiOperation({ summary: 'List custom report definitions (keyset)' })
  @ProjectedResponse(CustomReportListDto)
  getCustomReports(@Query() query: CustomReportPageQueryDto) {
    return this.reports.list(query);
  }

  @Post()
  @CrossTenantResourceTarget({ body: ['tenant_id'] })
  @PlatformTenantLifecycle()
  @ApiOperation({ summary: 'Create a custom report about one school' })
  @ProjectedResponse(CustomReportDto, { created: true })
  @ApiConflictResponse({ description: 'intent_id reused with other content' })
  createCustomReport(@Body() dto: CreateCustomReportDto, @Req() req: Request) {
    return this.reports.create(requestGrantPrincipalId(req), dto);
  }

  @Post(':id/run')
  @PlatformTenantLifecycle()
  @HttpCode(200)
  @ApiOperation({ summary: 'Run a custom report: one keyset page of rows' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ProjectedResponse(CustomReportRunDto)
  runCustomReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CustomReportPageQueryDto,
  ) {
    return this.reports.run(id, query);
  }
}
