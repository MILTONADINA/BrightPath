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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UniversityDashboardService } from './university-dashboard.service';
import {
  DVCPendingKind,
  DVCPendingQueryDto,
} from './dto/dvc-pending-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { universityAuthorizationContext } from './university-authorization-context.helper';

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
  @ApiParam({ name: 'kind', enum: ['research'] })
  getPending(
    @Req() req: RoleScopedRequest,
    // Theses are served by UniversityThesisListController, behind a grant.
    @Param('kind', new ParseEnumPipe({ research: 'research' }))
    kind: DVCPendingKind,
    @Query() query: DVCPendingQueryDto,
  ) {
    requireTenantId(req.user?.tenant_id);
    // SEC-F8-SIB: the queue is bounded by the schools of the admitting rows.
    return this.dashboard.getDVCPending(
      universityAuthorizationContext(req),
      kind,
      query,
    );
  }
}
