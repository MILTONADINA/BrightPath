import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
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
  TvetPlacementLogDeviceAckPageDto,
  TvetPlacementLogPageQueryDto,
  TvetPlacementLogSyncEntryDto,
  TvetPlacementLogSyncResultDto,
} from './dto/logbook-sync.dto';
import {
  RoleAwareRequest,
  routeOwnerContext,
} from './tvet-logbook-owner-context.helper';
import { TvetLogbookSyncService } from './tvet-logbook-sync.service';

/** feature-92 FR-014 / US-92.7: learner log-entry sync and device acknowledgements. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Not the learner of this placement, PLACEMENT.CAPABILITY.UNGRANTED (offline origin) or PLACEMENT.ATTACHMENT.INTAKE_DISABLED',
})
@ApiNotFoundResponse({ description: 'Placement not found in the caller scope' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetLogbookSyncController {
  constructor(private readonly logSync: TvetLogbookSyncService) {}

  @Post('attachments/:attachmentId/log-sync')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Sync one learner log entry with stable identity and device sequence (duplicate returns the stored version; divergent or out-of-order is a typed conflict)',
  })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  @ApiBody({ type: TvetPlacementLogSyncEntryDto })
  @ApiOkResponse({
    type: TvetPlacementLogSyncResultDto,
    description: 'Created, or the stored version for a duplicate submit',
  })
  @ApiConflictResponse({
    description:
      'PLACEMENT.SYNC.DIVERGENT, PLACEMENT.SYNC.OUT_OF_ORDER, PLACEMENT.OFFLINE.BOUNDS_UNDECIDED, PLACEMENT.OFFLINE.BOUND_EXCEEDED or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST; nothing was saved',
  })
  sync(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Body() dto: TvetPlacementLogSyncEntryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetPlacementLogSyncResultDto> {
    return this.logSync.sync(attachmentId, routeOwnerContext(req), dto);
  }

  @Get('attachments/:attachmentId/log-sync/devices')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary:
      'Server-acknowledged entries per device for the learner own placement (anything above the acknowledged sequence is not saved)',
  })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  @ApiOkResponse({ type: TvetPlacementLogDeviceAckPageDto })
  deviceAcks(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Query() query: TvetPlacementLogPageQueryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetPlacementLogDeviceAckPageDto> {
    return this.logSync.deviceAcks(attachmentId, routeOwnerContext(req), query);
  }
}
