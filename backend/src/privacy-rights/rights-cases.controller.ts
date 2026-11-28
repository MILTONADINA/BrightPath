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
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { privacyActor } from './privacy-actor.helper';
import { RightsCaseTransition } from './rights-case-api-helper';
import { PrivacyListRightsCasesQueryDto } from './dto/privacy-rights-case.dto';
import {
  PrivacyAppealRightsCaseDto,
  PrivacyDecideRightsCaseDto,
  PrivacyRightsCaseViewDto,
  PrivacyVerifyRightsCaseDto,
} from './dto/privacy-rights-decision.dto';
import type { RightsCaseView } from './rights-case-view.select';
import { PrivacyRightsCasePageView } from './dto/privacy-rights-response.dto';

/**
 * Feature 83 rights cases (BP-PRIVACY-RIGHTS-001). POST / and GET :id
 * duplicated the feature 24 routes and were removed (feature 24 owns them;
 * see locale-policy/locale-policy-rights-route-merge.helper.ts). Deferred in release 1:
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

  @Get()
  @Roles(...privacyGrants('privacy.rights_case.read'))
  @ApiOperation({
    summary: 'List rights cases in the caller scope (keyset, at most 100)',
  })
  @ApiResponse({
    status: 200,
    type: PrivacyRightsCasePageView,
    description: 'Page of cases',
  })
  list(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Query() query: PrivacyListRightsCasesQueryDto,
  ) {
    return this.intake.list(privacyActor(user, req), query);
  }

  @Post(':id/verify')
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  @RightsCaseTransition(
    'privacy.rights_case.verify',
    'Record identity and authority; unrelated requesters are denied without disclosure',
  )
  verify(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyVerifyRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.verifyIdentity(privacyActor(user, req), id, dto);
  }

  @Post(':id/decide')
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  @RightsCaseTransition(
    'privacy.rights_case.decide',
    'Decide the case and plan its per-store work items',
  )
  decide(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyDecideRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.decide(privacyActor(user, req), id, dto);
  }

  @Post(':id/appeal')
  @ApiOkResponse({ type: PrivacyRightsCaseViewDto })
  @RightsCaseTransition(
    'privacy.rights_case.appeal',
    'Record an appeal against a decision or closure',
    null,
  )
  appeal(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyAppealRightsCaseDto,
  ): Promise<RightsCaseView> {
    return this.decisions.appeal(privacyActor(user, req), id, dto);
  }
}
