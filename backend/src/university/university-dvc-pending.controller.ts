import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UniversityDashboardService } from './university-dashboard.service';
import {
  DVCPendingKind,
  DVCPendingQueryDto,
} from './dto/dvc-pending-query.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university/dvc/pending')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
)
export class UniversityDVCPendingController {
  constructor(private readonly dashboard: UniversityDashboardService) {}

  @Get(':kind')
  @ApiOperation({ summary: 'Paginated DVC pending approval queue' })
  @ApiParam({ name: 'kind', enum: ['research', 'thesis'] })
  getPending(
    @Req() req: Request,
    @Param('kind', new ParseEnumPipe(DVCPendingKind)) kind: DVCPendingKind,
    @Query() query: DVCPendingQueryDto,
  ) {
    return this.dashboard.getDVCPending(
      requireTenantId(req.user?.tenant_id),
      kind,
      query,
    );
  }
}
