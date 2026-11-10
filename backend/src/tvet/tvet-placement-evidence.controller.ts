import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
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

/** feature-92 FR-001/FR-002: placement requirement and evidence records. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementEvidenceController {
  constructor(private readonly evidence: TvetPlacementEvidenceService) {}

  @Post('attachments/:id/plan-obligations')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Publish the next versioned plan obligations (duration, attendance, evidence) for a pending placement',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PublishPlanObligationsDto })
  publishPlanObligations(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishPlanObligationsDto,
    @Req() req: Request,
  ) {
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
  @ApiOperation({
    summary:
      'Publish a versioned placement requirement for a programme version (no record = no requirement)',
  })
  @ApiBody({ type: PublishPlacementRequirementDto })
  publishRequirement(
    @Body() dto: PublishPlacementRequirementDto,
    @Req() req: Request,
  ) {
    return this.evidence.publishRequirement(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post('placement-evidence')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Record the next append-only evidence version for a placement site or plan and evidence class',
  })
  @ApiBody({ type: RecordPlacementEvidenceDto })
  recordEvidence(@Body() dto: RecordPlacementEvidenceDto, @Req() req: Request) {
    return this.evidence.recordEvidence(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }
}
