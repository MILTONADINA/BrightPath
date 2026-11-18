import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { privacyActor } from './privacy-actor.helper';
import {
  IDEMPOTENCY_HEADER,
  RightsCaseTransition,
} from './rights-case-api-helper';
import {
  PrivacyListRightsCasesQueryDto,
  PrivacyOpenRightsCaseDto,
  PrivacyRightsIntakeAcknowledgementDto,
} from './dto/privacy-rights-case.dto';
import {
  PrivacyAppealRightsCaseDto,
  PrivacyDecideRightsCaseDto,
  PrivacyRightsCaseViewDto,
  PrivacyVerifyRightsCaseDto,
} from './dto/privacy-rights-decision.dto';
import type { RightsCaseView } from './rights-case-view.select';

/**
 * Feature 83 rights cases (BP-PRIVACY-RIGHTS-001). Deferred in release 1:
 * grants are empty (deny by default) and the release admission guard refuses
 * product traffic in deployed runtimes. Out-of-scope and absent subjects
 * answer the same 404 RIGHTS.SUBJECT.UNRESOLVED.
 */
@ApiTags('privacy')
@Controller('privacy/rights-cases')
@UseGuards(SupabaseGuard, RolesGuard)
export class RightsCasesController {
  constructor(
    private readonly intake: RightsCaseIntakeService,
    private readonly decisions: RightsCaseDecisionService,
  ) {}

  @Post()
  @HttpCode(202)
  @Roles(...privacyGrants('privacy.rights_case.open'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Record an identity-opaque rights request (one case per subject and type)',
  })
  @ApiResponse({ status: 202, type: PrivacyRightsIntakeAcknowledgementDto })
  @ApiResponse({
    status: 409,
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  open(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: PrivacyOpenRightsCaseDto,
  ) {
    return this.intake.open(privacyActor(user, req), dto);
  }

  @Get()
  @Roles(...privacyGrants('privacy.rights_case.read'))
  @ApiOperation({
    summary: 'List rights cases in the caller scope (keyset, at most 100)',
  })
  @ApiResponse({ status: 200, description: 'Page of cases' })
  list(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Query() query: PrivacyListRightsCasesQueryDto,
  ) {
    return this.intake.list(privacyActor(user, req), query);
  }

  @Get(':id')
  @Roles(...privacyGrants('privacy.rights_case.read'))
  @ApiOperation({
    summary: 'Read one rights case with its work items and receipt',
  })
  @ApiResponse({ status: 200, description: 'The case' })
  @ApiResponse({ status: 404, description: 'RIGHTS.SUBJECT.UNRESOLVED' })
  get(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intake.get(privacyActor(user, req), id);
  }

  @Post(':id/verify')
  @RightsCaseTransition(
    'privacy.rights_case.verify',
    'Record identity and authority; unrelated requesters are denied without disclosure',
  )
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  verify(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyVerifyRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.verifyIdentity(privacyActor(user, req), id, dto);
  }

  @Post(':id/decide')
  @RightsCaseTransition(
    'privacy.rights_case.decide',
    'Decide the case and plan its per-store work items',
  )
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  decide(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyDecideRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.decide(privacyActor(user, req), id, dto);
  }

  @Post(':id/appeal')
  @RightsCaseTransition(
    'privacy.rights_case.appeal',
    'Record an appeal against a decision or closure',
    null,
  )
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  appeal(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyAppealRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.appeal(privacyActor(user, req), id, dto);
  }
}
