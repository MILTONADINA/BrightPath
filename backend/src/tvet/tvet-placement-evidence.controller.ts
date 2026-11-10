import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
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

/** feature-92 FR-001/FR-002: placement requirement and evidence records. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementEvidenceController {
  constructor(private readonly evidence: TvetPlacementEvidenceService) {}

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
