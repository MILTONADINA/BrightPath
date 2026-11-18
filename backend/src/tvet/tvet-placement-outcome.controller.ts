import {
  Body,
  Controller,
  Get,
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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PlacementOutcomeDto } from './dto/placement-outcome.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementOutcomeService } from './tvet-placement-outcome.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementOutcomeListResponseDto,
  TvetPlacementReadsPageQueryDto,
} from './dto/tvet-placement-reads.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { listPlacementOutcomes } from './tvet-placement-outcome-read.helper';
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

/** feature-92 FR-012: the placement outcome transition (replaces /complete) and its history read. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementOutcomeController {
  constructor(
    private readonly outcomes: TvetPlacementOutcomeService,
    private readonly prisma: PrismaService,
    private readonly grants: PlacementGrantSource,
  ) {}

  // Route door only: authority is the placement.outcome.read grant (deny by default).
  @Get('attachments/:id/outcomes')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Keyset page (max 100) of the immutable outcome history, latest first (capability placement.outcome.read)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TvetPlacementOutcomeListResponseDto })
  @ApiNotFoundResponse({ description: 'Unknown or out-of-scope placement' })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TvetPlacementReadsPageQueryDto,
    @Req() req: Request,
  ) {
    return listPlacementOutcomes(this.prisma, this.grants, id, query, {
      tenantId: requireTenantId(req.user?.tenant_id),
      actorId: requireActorId(req.user?.sub),
      organizationScope: tvetOrganizationCaller(
        req as Request & TvetOrganizationRequest,
      ).organizationScope,
    });
  }

  // Route door only: authority is the placement.outcome.record capability grant.
  @Post('attachments/:id/outcomes')
  @Roles(...ATTACHMENT_READ_ROLES)
  @Contract.ApiTvetPlacementOutcomeCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementOutcomeDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementOutcomeDto,
    @Req() req: Request,
  ): Promise<TvetRes.TvetPlacementOutcomeRecordResponseDto> {
    return this.outcomes.record(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      tvetOrganizationCaller(req as Request & TvetOrganizationRequest)
        .organizationScope,
    );
  }
}
