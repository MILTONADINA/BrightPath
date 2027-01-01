import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';
import { TertiaryRegistrationCommitResponseDto } from './dto/tertiary-registration-commit.dto';
import {
  RegistrationTransitionDto,
  TertiaryRegistrationTransitionResultDto,
} from './dto/tertiary-registration-transition.dto';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { UniversityRegistrationSubmitService } from './university-registration-submit.service';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import {
  learnerRegistrationReplayView,
  learnerWithdrawalReplayView,
} from './university-registration-grant.helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * FR-027 (J071, PROVISIONAL): a learner's own evaluate, submit and withdraw.
 * The STUDENT role only reaches the route; the account named on the learner
 * record, checked in the writing transaction, is what admits.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/my-registrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationLearnerController {
  constructor(
    private readonly evaluations: UniversityRegistrationEvaluateService,
    private readonly submissions: UniversityRegistrationSubmitService,
    private readonly transitions: UniversityRegistrationTransitionService,
  ) {}

  @Post('evaluate')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'A learner checks their own registration before submitting it',
  })
  @ApiResponse({ status: 200, description: 'Predicate verdicts' })
  @ApiResponse({ status: 403, description: 'Not the learner of this record' })
  evaluate(
    @Body() dto: EvaluateTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.evaluations.evaluate(
      universityAuthorizationContext(req),
      dto,
      'learner',
    );
  }

  @Post('submit')
  @ReplayedThrough(learnerRegistrationReplayView)
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'A learner submits their own registration' })
  @ApiOkResponse({ type: TertiaryRegistrationCommitResponseDto })
  @ApiResponse({ status: 403, description: 'Not the learner of this record' })
  @ApiResponse({ status: 409, description: 'Changed since validation' })
  @ApiResponse({ status: 422, description: 'A predicate refused' })
  submit(
    @Body() dto: SubmitTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.submissions.submit(
      universityAuthorizationContext(req),
      dto,
      'learner',
    );
  }

  @Post('withdraw')
  @ReplayedThrough(learnerWithdrawalReplayView)
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'A learner withdraws from their own course' })
  @ApiOkResponse({ type: TertiaryRegistrationTransitionResultDto })
  @ApiResponse({ status: 403, description: 'Not the learner of this record' })
  @ApiResponse({ status: 409, description: 'Stale base or reused intent' })
  @ApiResponse({ status: 422, description: 'Closed window or seat not held' })
  withdraw(
    @Body() dto: RegistrationTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.transitions.transition(
      'withdraw',
      universityAuthorizationContext(req),
      dto,
      'learner',
    );
  }
}
