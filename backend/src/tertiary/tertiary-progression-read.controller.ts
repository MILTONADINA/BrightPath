import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryDeferralConsequencesQueryDto,
  TertiaryDeferralConsequencesView,
  TertiaryDeferralListQueryDto,
  TertiaryDeferralPageView,
  TertiaryProgressionDecisionListQueryDto,
  TertiaryProgressionDecisionPageView,
} from './dto/tertiary-progression-read.dto';
import { rolesForAnyTertiaryCapability } from './tertiary-graduation-read.helper';
import { holdsTertiaryCapability } from './tertiary-progression-read.helper';
import { TertiaryProgressionReadService } from './tertiary-progression-read.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

/**
 * Staff reads of standing, probation, discontinuation and deferral records.
 * Each read is granted only to holders of a capability that already operates
 * on that resource (deny by default; OWNER-GRANT-001 undecided). Ordinary
 * programme status and the protected deferral reason stay on
 * TertiaryDeferralController and are not duplicated here.
 */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryProgressionReadController {
  constructor(private readonly reads: TertiaryProgressionReadService) {}

  @Get('progression-decisions')
  @Roles(
    ...rolesForAnyTertiaryCapability(
      'tertiary.progression.decide',
      'tertiary.progression.discontinue',
    ),
  )
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Standing, probation and discontinuation decisions with rule version, evidence summary, support interval and appeal window',
  })
  @ApiOkResponse({ type: TertiaryProgressionDecisionPageView })
  @ApiNotFoundResponse({
    description: 'TERTIARY.RESOURCE.NOT_FOUND (school outside scope)',
  })
  decisions(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryProgressionDecisionListQueryDto,
  ): Promise<TertiaryProgressionDecisionPageView> {
    const org = query.organization_id;
    return this.reads.listDecisions(tertiaryActor(req), query, {
      decide: holdsTertiaryCapability(req, 'tertiary.progression.decide', org),
      discontinue: holdsTertiaryCapability(
        req,
        'tertiary.progression.discontinue',
        org,
      ),
    });
  }

  @Get('deferrals')
  @Roles(
    ...rolesForAnyTertiaryCapability(
      'tertiary.deferral.decide',
      'tertiary.deferral.reason.read',
    ),
  )
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Deferral and reinstatement records: minimal ordinary state only, never the reason',
  })
  @ApiOkResponse({ type: TertiaryDeferralPageView })
  @ApiNotFoundResponse({
    description: 'TERTIARY.RESOURCE.NOT_FOUND (school outside scope)',
  })
  deferrals(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryDeferralListQueryDto,
  ): Promise<TertiaryDeferralPageView> {
    const org = query.organization_id;
    return this.reads.listDeferrals(tertiaryActor(req), query, {
      decide: holdsTertiaryCapability(req, 'tertiary.deferral.decide', org),
      read_reason: holdsTertiaryCapability(
        req,
        'tertiary.deferral.reason.read',
        org,
      ),
    });
  }

  @Get('deferrals/:id/consequences')
  @Roles(
    ...rolesForAnyTertiaryCapability(
      'tertiary.deferral.decide',
      'tertiary.deferral.reason.read',
    ),
  )
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Academic, access, fee and return consequences recorded from the approved policy, plus the reinstatement revalidation receipt',
  })
  @ApiOkResponse({ type: TertiaryDeferralConsequencesView })
  @ApiNotFoundResponse({ description: 'TERTIARY.RESOURCE.NOT_FOUND' })
  consequences(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryDeferralConsequencesQueryDto,
  ): Promise<TertiaryDeferralConsequencesView> {
    return this.reads.consequences(tertiaryActor(req), id, query);
  }
}
