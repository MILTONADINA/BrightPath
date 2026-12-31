import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  CohortChoicePageView,
  CohortProfilesProfileChoicesQueryDto,
  CohortProfilesSchoolChoicesQueryDto,
  ProfileChoicePageView,
  SchoolChoicePageView,
} from './dto/cohort-profiles-choices.dto';
import { OperatorChoicesService } from './operator-choices.service';
import { statingMode } from './stating-mode.helper';

type IdentityRequest = { user?: { sub?: string | null } };

/** Feature 08 FR-013: the lists of the operator claim and budget screens. */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'PROFILE.CAPABILITY.NOT_GRANTED' })
@Controller('profile/operator-choices')
@UseGuards(SupabaseGuard)
export class OperatorChoicesController {
  constructor(private readonly choices: OperatorChoicesService) {}

  @Get('schools')
  @ApiOperation({ summary: 'Live schools by name with their release cohort' })
  @ProjectedResponse(SchoolChoicePageView)
  async schools(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesSchoolChoicesQueryDto,
  ) {
    return statingMode(
      this.choices.schools(requestGrantPrincipalId(req), query),
    );
  }

  @Get('profiles')
  @ApiOperation({ summary: 'Admitted release profile names and versions' })
  @ProjectedResponse(ProfileChoicePageView)
  async profiles(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesProfileChoicesQueryDto,
  ) {
    return statingMode(
      this.choices.profiles(requestGrantPrincipalId(req), query),
    );
  }

  @Get('cohorts')
  @ApiOperation({ summary: 'Cohorts with a stored signed change' })
  @ProjectedResponse(CohortChoicePageView)
  async cohorts(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesProfileChoicesQueryDto,
  ) {
    return statingMode(
      this.choices.cohorts(requestGrantPrincipalId(req), query),
    );
  }
}
