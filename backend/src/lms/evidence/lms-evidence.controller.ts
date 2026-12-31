import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LmsCompletionEvidenceLifecycleService } from './lms-completion-evidence-lifecycle.service';
import { LmsDiscussionPolicyLifecycleService } from './lms-discussion-policy-lifecycle.service';
import { LmsEvidenceActors } from './lms-evidence-actor.service';
import {
  LmsCompletionWriteDto,
  LmsDiscussionPolicyWriteDto,
  LmsEvidenceReceiptDto,
  LmsMediaWriteDto,
} from './lms-evidence.dto';
import { LmsMediaRepresentationLifecycleService } from './lms-media-representation-lifecycle.service';

/**
 * Publish, record and revoke evidence. Measurement evidence has no route: its
 * table is control-plane and no tenant route writes it (feature 69).
 */
@ApiTags('LMS Evidence')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/evidence')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsEvidenceController {
  constructor(
    private readonly actors: LmsEvidenceActors,
    private readonly discussions: LmsDiscussionPolicyLifecycleService,
    private readonly completions: LmsCompletionEvidenceLifecycleService,
    private readonly representations: LmsMediaRepresentationLifecycleService,
  ) {}

  @Post('discussion-policies')
  @SkipRoles()
  @ApiOperation({ summary: 'Publish a discussion policy version' })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  async publishDiscussionPolicy(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsDiscussionPolicyWriteDto,
  ): Promise<LmsEvidenceReceiptDto> {
    const { schoolId, ...command } = dto;
    const actor = await this.actors.resolve(req, schoolId);
    return this.discussions.publish(actor, {
      ...command,
      organizationId: schoolId,
    });
  }

  @Post('completion')
  @SkipRoles()
  @ApiOperation({ summary: 'Record or revoke completion evidence' })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  async recordCompletion(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsCompletionWriteDto,
  ): Promise<LmsEvidenceReceiptDto> {
    const { schoolId, ...command } = dto;
    const actor = await this.actors.resolve(req, schoolId);
    return this.completions.record(actor, {
      ...command,
      organizationId: schoolId,
    });
  }

  @Post('media-representations')
  @SkipRoles()
  @ApiOperation({ summary: 'Record a measured media representation' })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  async recordRepresentation(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsMediaWriteDto,
  ): Promise<LmsEvidenceReceiptDto> {
    const { schoolId, ...command } = dto;
    const actor = await this.actors.resolve(req, schoolId);
    return this.representations.record(actor, {
      ...command,
      organizationId: schoolId,
    });
  }
}
