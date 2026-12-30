import {
  Body,
  Controller,
  Get,
  Headers,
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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  PlacementResultHistoryQueryDto,
  PlacementResultHistoryResponseDto,
  PlacementResultProjectionResponseDto,
  PlacementResultPublishDto,
  PlacementResultVersionResponseDto,
} from './dto/placement-result.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireResultIdempotencyKey } from './tvet-placement-result-common.helper';
import { TvetPlacementResultService } from './tvet-placement-result.service';

const scopeOf = (req: Request) =>
  tvetOrganizationCaller(req as Request & TvetOrganizationRequest)
    .organizationScope;

/** feature-92 FR-013: publish and read placement result versions. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PLACEMENT.CAPABILITY.UNGRANTED or PLACEMENT.ACTOR.CONFLICTED',
})
@ApiNotFoundResponse({
  description: 'Unknown or out-of-scope placement or outcome',
})
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementResultController {
  constructor(private readonly results: TvetPlacementResultService) {}

  // Route door only: authority is the placement.result.publish capability grant.
  @Post('attachments/:id/results')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Publish the latest recorded outcome as an immutable, appealable result version (capability placement.result.publish; idempotent by intent_id; checks base_result_version)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody({ type: PlacementResultPublishDto })
  @ApiCreatedResponse({ type: PlacementResultVersionResponseDto })
  @ApiConflictResponse({
    description:
      'WORKFLOW.VERSION.STALE, PLACEMENT.RESULT.ALREADY_PUBLISHED, PLACEMENT.RESULT.OUTCOME_SUPERSEDED, PLACEMENT.RESULT.APPEAL_PENDING, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementResultPublishDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ) {
    requireResultIdempotencyKey(key);
    return this.results.publish(
      id,
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorId: requireActorId(req.user?.sub),
        organizationScope: scopeOf(req),
      },
      dto,
    );
  }

  @Get('attachments/:id/results')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Immutable result version history, newest first (at most 100 per page)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PlacementResultHistoryResponseDto })
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PlacementResultHistoryQueryDto,
    @Req() req: Request,
  ) {
    return this.results.history(
      id,
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        organizationScope: scopeOf(req),
      },
      query,
    );
  }

  @Get('attachments/:id/results/projection')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'The result the award/grade projection may read: only the latest published version with no pending appeal',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PlacementResultProjectionResponseDto })
  projection(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.results.projection(id, {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationScope: scopeOf(req),
    });
  }
}
