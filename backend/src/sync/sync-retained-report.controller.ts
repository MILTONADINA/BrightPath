import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SyncRetainedReportParamsDto } from './dto/sync-retained-report-params.dto';
import { SyncRetainedReportViewDto } from './dto/sync-retained-report-view.dto';
import { SyncRetainedReportService } from './sync-retained-report.service';

@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retained-reports')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncRetainedReportController {
  constructor(private readonly service: SyncRetainedReportService) {}

  @Get(':reportId')
  @ApiOperation({
    summary:
      'Read a retained offline report as-of identity; lock and purge at expiry or revocation (FR-005)',
  })
  @ApiParam({ name: 'reportId', format: 'uuid' })
  @ApiOkResponse({ type: SyncRetainedReportViewDto })
  read(
    @Req() req: AuthenticatedRequest,
    @Param() params: SyncRetainedReportParamsDto,
  ): Promise<SyncRetainedReportViewDto> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.read(
      params.reportId,
      tenantId,
      req.user.sub,
      new Date(),
    );
  }
}
