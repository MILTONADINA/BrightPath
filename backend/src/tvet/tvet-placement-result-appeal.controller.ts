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
} from './dto/placement-result.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireResultIdempotencyKey } from './tvet-placement-result-common.helper';
import { TvetPlacementResultService } from './tvet-placement-result.service';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementReadsPageQueryDto } from './dto/tvet-placement-reads.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { listPlacementResultAppeals } from './tvet-placement-result-appeal-read.helper';
import * as docs from './tvet-placement-result-appeal.swagger';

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
@ApiForbiddenResponse(docs.CONTROLLER_FORBIDDEN)
@ApiNotFoundResponse(docs.CONTROLLER_NOT_FOUND)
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
  @ApiOperation(docs.LIST_OP)
  @ApiParam(docs.LIST_PARAM)
  @ApiOkResponse(docs.LIST_OK)
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TvetPlacementReadsPageQueryDto,
    @Req() req: Request,
  ) {
    const { tenantId, actorId, organizationScope } = callerOf(req);
    return listPlacementResultAppeals(this.prisma, this.grants, id, query, {
      tenantId,
      actorId,
      organizationScope,
    });
  }

  // Route door only: authority is the placement.result.appeal.open grant plus the appeal policy.
  @Post('attachments/:id/results/appeals')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.OPEN_OP)
  @ApiParam(docs.OPEN_PARAM)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody(docs.OPEN_BODY)
  @ApiCreatedResponse(docs.OPEN_CREATED)
  @ApiConflictResponse(docs.OPEN_CONFLICT)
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
  @ApiOperation(docs.RESOLVE_OP)
  @ApiParam(docs.RESOLVE_PARAM)
  @ApiParam(docs.RESOLVE_PARAM_2)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody(docs.RESOLVE_BODY)
  @ApiCreatedResponse(docs.RESOLVE_CREATED)
  @ApiBadRequestResponse(docs.RESOLVE_BAD_REQUEST)
  @ApiConflictResponse(docs.RESOLVE_CONFLICT)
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
