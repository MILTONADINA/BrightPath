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
import { SupabaseGuard } from '../auth/supabase.guard';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { localeEvidenceDraft } from './operator-draft.helper';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleParamDto,
  CohortProfilesRecordBudgetDto,
} from './dto/cohort-profiles-evidence.dto';
import {
  ProfileLocaleAdmissionView,
  ProfilePerformanceBudgetView,
} from './dto/cohort-profiles-response.dto';

type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Control-plane profile evidence (feature 08 FR-002, FR-003). Platform scope
 * only; recording evidence enables no operation, locale or claim by itself.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PROFILE.CAPABILITY.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('profile')
@UseGuards(SupabaseGuard)
export class ProfileEvidenceController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly budgets: ProfileBudgetsService,
    private readonly locales: ProfileLocaleAdmissionService,
  ) {}

  @Post('budgets')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record a measured performance budget (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: ProfilePerformanceBudgetView,
    description: 'Recorded or replayed',
  })
  @ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
  @ApiResponse({
    status: 422,
    description: 'PROFILE.BUDGET.METHODOLOGY_MISSING',
  })
  async recordBudget(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesRecordBudgetDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireOperatorWrite(
      actorId,
      'profile.budget.record',
      req,
    );
    return this.budgets.recordBudget(actorId, dto);
  }

  @Post('locales/:locale/admission')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Admit a locale from complete journey evidence (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: ProfileLocaleAdmissionView,
    description: 'Admitted or replayed',
  })
  @ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
  @ApiResponse({
    status: 422,
    description:
      'PROFILE.LOCALE.UNTRANSLATED_CRITICAL_TEXT or PROFILE.LOCALE.A11Y_EVIDENCE_MISSING',
  })
  async admitLocale(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesLocaleParamDto,
    @Body() dto: CohortProfilesLocaleAdmissionDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireApproval(
      actorId,
      'profile.locale.admit',
      localeEvidenceDraft(params.locale, dto),
      req,
    );
    return this.locales.admitLocale(actorId, params.locale, dto);
  }
}
