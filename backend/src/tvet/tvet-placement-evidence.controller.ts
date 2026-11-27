import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  ATTACHMENT_APPROVAL_ROLES,
  ATTACHMENT_MANAGE_ROLES,
  ATTACHMENT_READ_ROLES,
} from './tvet-attachment-access';
import {
  PublishPlacementRequirementDto,
  RecordPlacementEvidenceDto,
} from './dto/placement-evidence.dto';
import { TvetPlacementEvidenceService } from './tvet-placement-evidence.service';
import { PublishPlanObligationsDto } from './dto/placement-plan.dto';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementEvidenceGapsResponseDto } from './dto/tvet-placement-reads.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { readPlacementEvidenceGaps } from './tvet-placement-evidence-read.helper';
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

/** feature-92 FR-001/FR-002: placement requirement and evidence records. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementEvidenceController {
  constructor(
    private readonly evidence: TvetPlacementEvidenceService,
    private readonly prisma: PrismaService,
    private readonly grants: PlacementGrantSource,
  ) {}

  // Route door only: authority is the placement.evidence.read grant (deny by default).
  @Get('attachments/:id/evidence-gaps')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Current site and plan evidence set with status and owner, evaluated as approval and start do (capability placement.evidence.read)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TvetPlacementEvidenceGapsResponseDto })
  @ApiNotFoundResponse({ description: 'Unknown or out-of-scope placement' })
  evidenceGaps(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return readPlacementEvidenceGaps(this.prisma, this.grants, id, {
      tenantId: requireTenantId(req.user?.tenant_id),
      actorId: requireActorId(req.user?.sub),
      organizationScope: tvetOrganizationCaller(
        req as Request & TvetOrganizationRequest,
      ).organizationScope,
    });
  }

  @Post('attachments/:id/plan-obligations')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @Contract.ApiTvetPlanObligationsCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PublishPlanObligationsDto })
  publishPlanObligations(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishPlanObligationsDto,
    @Req() req: Request,
  ): Promise<TvetRes.TvetPlacementPlanObligationsResponseDto> {
    const caller = tvetOrganizationCaller(
      req as Request & TvetOrganizationRequest,
    );
    return this.evidence.publishPlanObligations(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      caller.organizationScope,
    );
  }

  @Post('placement-requirements')
  @Roles(...ATTACHMENT_APPROVAL_ROLES)
  @Contract.ApiTvetPlacementRequirementCreated()
  @ApiBody({ type: PublishPlacementRequirementDto })
  publishRequirement(
    @Body() dto: PublishPlacementRequirementDto,
    @Req() req: Request,
  ): Promise<TvetRes.TvetPlacementRequirementVersionResponseDto> {
    return this.evidence.publishRequirement(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post('placement-evidence')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @Contract.ApiTvetPlacementEvidenceCreated()
  @ApiBody({ type: RecordPlacementEvidenceDto })
  recordEvidence(
    @Body() dto: RecordPlacementEvidenceDto,
    @Req() req: Request,
  ): Promise<TvetRes.TvetPlacementEvidenceVersionResponseDto> {
    return this.evidence.recordEvidence(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }
}
