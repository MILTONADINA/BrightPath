import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  TvetPlacementLogPageQueryDto,
  TvetPlacementSupervisorViewDto,
} from './dto/logbook-sync.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  RoleAwareRequest,
  routeOwnerContext,
} from './tvet-logbook-owner-context.helper';
import { TvetSupervisorViewService } from './tvet-supervisor-view.service';

// Route door only: authority is the caller's current supervisor assignment.
const STAFF_DOOR = [...ATTACHMENT_READ_ROLES, UserRole.INSTRUCTOR] as const;

/** feature-92 FR-014 / US-92.7: purpose-scoped supervisor read of one placement. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PLACEMENT.SUPERVISOR.NOT_CURRENT or missing school scope',
})
@ApiNotFoundResponse({ description: 'Placement not found in the caller scope' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetSupervisorViewController {
  constructor(private readonly views: TvetSupervisorViewService) {}

  @Get('supervisor/placements/:id/view')
  @Roles(...STAFF_DOOR)
  @ApiOperation({
    summary:
      'Current entry versions, evidence metadata and exact-version attestation counts for the caller own supervised placement (paged, max 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TvetPlacementSupervisorViewDto })
  view(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TvetPlacementLogPageQueryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetPlacementSupervisorViewDto> {
    return this.views.view(id, routeOwnerContext(req), query);
  }
}
