import { requestGrantPrincipalId } from '../common/request-identity';
import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import type { LiveAgain } from './release-recheck.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  localeEvidenceDraft,
  releaseManifestDraft,
  signalInventoryDraft,
} from './operator-draft.helper';
import { OperatorDraftsService } from './operator-drafts.service';
import {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleParamDto,
} from './dto/cohort-profiles-evidence.dto';
import { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';
import { CohortProfilesDraftManifestDto } from './dto/cohort-profiles-release.dto';
import { CohortProfilesOperatorDraftView } from './dto/cohort-profiles-response.dto';

type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Feature 30 FR-062: one operator stores what another later approves. Storing a
 * draft admits, approves and enables nothing.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PROFILE.CAPABILITY.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
@Controller()
@UseGuards(SupabaseGuard)
export class OperatorDraftsController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly drafts: OperatorDraftsService,
  ) {}

  @Post('profile/locales/:locale/evidence-submissions')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Submit locale evidence for another operator to admit',
  })
  @ProjectedResponse(CohortProfilesOperatorDraftView, { created: true })
  async submitLocaleEvidence(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesLocaleParamDto,
    @Body() dto: CohortProfilesLocaleAdmissionDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireOperatorWrite(
      actorId,
      'profile.locale.submit',
      req,
    );
    const draft = localeEvidenceDraft(params.locale, dto);
    return this.drafts.submit(actorId, draft, dto.intent_id);
  }

  // Feature 30 FR-093: the drafter record ops/signal-inventories approves.
  @Post('ops/signal-inventory-drafts')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Draft a signal inventory for another operator to approve',
  })
  @ProjectedResponse(CohortProfilesOperatorDraftView, { created: true })
  async draftSignalInventory(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesApproveSignalInventoryDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireOperatorWrite(
      actorId,
      'ops.signal_inventory.draft',
      req,
    );
    const draft = signalInventoryDraft(dto);
    return this.drafts.submit(actorId, draft, dto.intent_id);
  }

  @Post('control/manifest-drafts')
  // Its own intent answers a retry, so the live read is never skipped.
  @SkipIdempotency()
  @UseGuards(PlatformOperatorGrantGuard)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Draft a release manifest for another operator to admit',
  })
  @ProjectedResponse(CohortProfilesOperatorDraftView, { created: true })
  async draftManifest(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesDraftManifestDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    const live: LiveAgain = (tx) =>
      this.access.requireOperatorWrite(
        actorId,
        'release.manifest.draft',
        req,
        undefined,
        tx,
      );
    await live();
    const draft = releaseManifestDraft(dto.manifest);
    return this.drafts.submit(actorId, draft, dto.intent_id, live);
  }
}
