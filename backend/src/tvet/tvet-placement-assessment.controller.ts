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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PlacementAssessmentSubmissionDto } from './dto/placement-assessment.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementAssessmentService } from './tvet-placement-assessment.service';

/** feature-92 FR-011: placement assessment against the approved schema. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementAssessmentController {
  constructor(private readonly assessment: TvetPlacementAssessmentService) {}

  // Route door only: authority is the per-role capability grant, not the role label.
  @Post('attachments/:id/assessments')
  @Roles(...ATTACHMENT_READ_ROLES, UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Record the immutable component outcomes of one assessor role against the approved schema (capability placement.assessment.record per role; idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementAssessmentSubmissionDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementAssessmentSubmissionDto,
    @Req() req: Request,
  ) {
    return this.assessment.record(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      tvetOrganizationCaller(req as Request & TvetOrganizationRequest)
        .organizationScope,
    );
  }
}
