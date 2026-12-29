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
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryDraftRuleDto,
  TertiaryPublishRuleDto,
  TertiaryRulePageDto,
  TertiaryRuleQueryDto,
  TertiaryRuleViewDto,
} from './dto/tertiary-policy-rule.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';
import { TertiaryNamedRouteGuard } from './tertiary-named-route.guard';
import { TertiaryRuleLifecycleService } from './tertiary-rule-lifecycle.service';

/**
 * SL-RULE routes. Reaching one grants nothing: the service requires a person
 * the school named as an approver for attendance rules.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiServiceUnavailableResponse({
  description: 'RELEASE_AUTHORITY_UNAVAILABLE: not admitted in this release',
})
@Controller('tertiary/attendance/policy-rules')
@UseGuards(
  TertiaryLifecycleRuntimeGuard,
  SupabaseGuard,
  TertiaryNamedRouteGuard,
)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryPolicyRulesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rules: TertiaryRuleLifecycleService,
  ) {}

  @Get()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'List the attendance rule versions of the school' })
  @ProjectedResponse(TertiaryRulePageDto)
  async list(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryRuleQueryDto,
  ) {
    return this.rules.list(await resolveTertiaryActor(this.prisma, req), query);
  }

  @Post()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft the next version of a rule' })
  @ProjectedResponse(TertiaryRuleViewDto, { created: true })
  @ApiConflictResponse({
    description:
      'STATE.CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async draft(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryDraftRuleDto,
  ) {
    return this.rules.draft(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Post(':ruleId/publication')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish a draft written by another person' })
  @ApiParam({ name: 'ruleId', format: 'uuid' })
  @ProjectedResponse(TertiaryRuleViewDto, { created: true })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' })
  async publish(
    @Req() req: RoleScopedRequest,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Body() dto: TertiaryPublishRuleDto,
  ) {
    return this.rules.publish(
      await resolveTertiaryActor(this.prisma, req),
      ruleId,
      dto,
    );
  }
}
