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
  ApiBadRequestResponse,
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
  PlacementResultAppealOpenDto,
  PlacementResultAppealResolveDto,
  PlacementResultAppealResponseDto,
  PlacementResultVersionResponseDto,
} from './dto/placement-result.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireResultIdempotencyKey } from './tvet-placement-result-common.helper';
import { TvetPlacementResultService } from './tvet-placement-result.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementReadsPageQueryDto,
  TvetPlacementResultAppealListResponseDto,
} from './dto/tvet-placement-reads.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { listPlacementResultAppeals } from './tvet-placement-result-appeal-read.helper';

const callerOf = (req: Request) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  actorId: requireActorId(req.user?.sub),
  organizationScope: tvetOrganizationCaller(
    req as Request & TvetOrganizationRequest,
  ).organizationScope,
});

/**
 * feature-92 FR-013: appeals against published placement results. Both
 * operations stay refused (PLACEMENT.APPEAL.POLICY_UNCONFIGURED) until an
 * appeal policy and capability grants are configured (OWNER-GRANT-001,
 * feature-92 OPEN question 1).
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PLACEMENT.CAPABILITY.UNGRANTED or PLACEMENT.ACTOR.CONFLICTED',
})
@ApiNotFoundResponse({ description: 'Unknown or out-of-scope placement, version or appeal' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementResultAppealController {
  constructor(
    private readonly results: TvetPlacementResultService,
    private readonly prisma: PrismaService,
    private readonly grants: PlacementGrantSource,
  ) {}

  // Route door only: authority is the placement.result.appeal.read grant (deny by default).
  @Get('attachments/:id/results/appeals')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'Keyset page (max 100) of appeals, newest first, each with its pending state (capability placement.result.appeal.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TvetPlacementResultAppealListResponseDto })
  list(@Param('id', ParseUUIDPipe) id: string, @Query() query: TvetPlacementReadsPageQueryDto, @Req() req: Request) {
    const { tenantId, actorId, organizationScope } = callerOf(req);
    return listPlacementResultAppeals(this.prisma, this.grants, id, query, { tenantId, actorId, organizationScope });
  }

  // Route door only: authority is the placement.result.appeal.open grant plus the appeal policy.
  @Post('attachments/:id/results/appeals')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Open an appeal against the latest published result version (capability placement.result.appeal.open; idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody({ type: PlacementResultAppealOpenDto })
  @ApiCreatedResponse({ type: PlacementResultAppealResponseDto })
  @ApiConflictResponse({
    description:
      'PLACEMENT.APPEAL.POLICY_UNCONFIGURED, PLACEMENT.APPEAL.WINDOW_CLOSED, PLACEMENT.APPEAL.EXISTS, WORKFLOW.VERSION.STALE, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  open(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementResultAppealOpenDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ) {
    requireResultIdempotencyKey(key);
    return this.results.openAppeal(id, callerOf(req), dto);
  }

  // Route door only: authority is the placement.result.appeal.resolve grant plus the appeal policy.
  @Post('attachments/:id/results/appeals/:appealId/resolve')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Resolve an open appeal by appending a superseding result version (capability placement.result.appeal.resolve; idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'appealId', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody({ type: PlacementResultAppealResolveDto })
  @ApiCreatedResponse({ type: PlacementResultVersionResponseDto })
  @ApiBadRequestResponse({ description: 'A varied decision without a different outcome kind' })
  @ApiConflictResponse({
    description:
      'PLACEMENT.APPEAL.POLICY_UNCONFIGURED, PLACEMENT.APPEAL.NOT_OPEN, PLACEMENT.OUTCOME.RULE_UNMET, WORKFLOW.VERSION.STALE, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('appealId', ParseUUIDPipe) appealId: string,
    @Body() dto: PlacementResultAppealResolveDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ) {
    requireResultIdempotencyKey(key);
    return this.results.resolveAppeal(id, appealId, callerOf(req), dto);
  }
}
