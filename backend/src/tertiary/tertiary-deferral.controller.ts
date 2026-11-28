import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryDeferralDecisionDto,
  TertiaryDeferralReasonQueryDto,
  TertiaryLearnerStatusQueryDto,
  TertiaryReinstatementDto,
} from './dto/tertiary-progression.dto';
import { TertiaryDeferralReadService } from './tertiary-deferral-read.service';
import { TertiaryDeferralService } from './tertiary-deferral.service';
import { TertiaryReinstatementService } from './tertiary-reinstatement.service';
import {
  TertiaryDeferralDecisionView,
  TertiaryDeferralReasonView,
  TertiaryProgrammeStatusView,
} from './dto/tertiary-progression-response.dto';

/** Deferral and reinstatement decisions; ordinary status and the protected reason are separate reads. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryDeferralController {
  constructor(
    private readonly deferrals: TertiaryDeferralService,
    private readonly reinstatements: TertiaryReinstatementService,
    private readonly reads: TertiaryDeferralReadService,
  ) {}

  @Post('deferrals')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.deferral.decide'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Decide a deferral request (protected reason stored apart)',
  })
  @ApiCreatedResponse({
    type: TertiaryDeferralDecisionView,
    description: 'Deferral decision recorded (or replayed)',
  })
  defer(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryDeferralDecisionDto,
  ) {
    return this.deferrals.decide(tertiaryActor(req), dto);
  }

  @Post('deferrals/:id/reinstatement')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.deferral.decide'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Reinstate after revalidating the current programme, prerequisites and rules',
  })
  @ApiCreatedResponse({
    type: TertiaryDeferralDecisionView,
    description: 'Reinstatement recorded (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description: 'TERTIARY.REINSTATEMENT.REFUSED with the exact reasons',
  })
  reinstate(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryReinstatementDto,
  ) {
    return this.reinstatements.reinstate(tertiaryActor(req), id, dto);
  }

  @Get('learners/:learnerRef/programme-status')
  @Roles(...rolesForTertiaryCapability('tertiary.learner.status.read'))
  @ApiOperation({
    summary: 'Ordinary programme status: minimal deferral state only',
  })
  @ApiOkResponse({
    type: TertiaryProgrammeStatusView,
    description: 'Minimal programme status',
  })
  status(
    @Req() req: RoleScopedRequest,
    @Param('learnerRef') learnerRef: string,
    @Query() query: TertiaryLearnerStatusQueryDto,
  ) {
    return this.reads.status(tertiaryActor(req), learnerRef, query);
  }

  @Get('deferrals/:id/reason')
  @Roles(...rolesForTertiaryCapability('tertiary.deferral.reason.read'))
  @ApiOperation({
    summary: 'Protected deferral reason (separate grant; the read is audited)',
  })
  @ApiOkResponse({
    type: TertiaryDeferralReasonView,
    description: 'Protected reason',
  })
  reason(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryDeferralReasonQueryDto,
  ) {
    return this.reads.reason(tertiaryActor(req), id, query);
  }
}
