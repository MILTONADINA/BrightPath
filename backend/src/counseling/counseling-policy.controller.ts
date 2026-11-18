import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { CounselingPolicyService } from './counseling-policy.service';
import {
  CounselingCreatePolicyDraftDto,
  PolicyDraftDto,
  PolicyVersionDto,
  PublishPolicyDraftDto,
} from './dto/policy.dto';

/**
 * Counseling policy routes (LB-08). Drafting and publishing are separate
 * capabilities; neither is granted by a role label. The release profile admits no
 * counseling operation (FR-009), so the profile guard answers 404 first.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/policy-drafts')
@CounselingOperation('counseling.policy')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingPolicyController {
  constructor(private readonly service: CounselingPolicyService) {}

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Draft the counseling policy values (not in force)',
  })
  @ApiCreatedResponse({ type: PolicyDraftDto })
  createDraft(
    @Body() dto: CounselingCreatePolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ): Promise<PolicyDraftDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.createDraft(actor, dto);
  }

  @Post(':draftId/publish')
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Publish a draft as the next immutable policy version',
  })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiCreatedResponse({ type: PolicyVersionDto })
  publishDraft(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: PublishPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ): Promise<PolicyVersionDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.publishDraft(actor, draftId, dto);
  }
}
