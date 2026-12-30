import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryConfigureLatePolicyDto,
  TertiaryLatePolicyViewDto,
} from './dto/tertiary-late-policy.dto';
import {
  TertiaryEngagementPageDto,
  TertiaryEngagementQueryDto,
} from './dto/tertiary-engagement.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryLatePolicyService } from './tertiary-late-policy.service';
import { TertiaryEngagementService } from './tertiary-engagement.service';

/** FR-005 late semantics and FR-006 engagement indicators (feature 86). */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope',
})
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryAttendancePolicyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly late: TertiaryLatePolicyService,
    private readonly engagement: TertiaryEngagementService,
  ) {}

  @Get('attendance/policies/:sessionPolicyId/late')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Read the late semantics of a session policy (absent means none)',
  })
  @ApiParam({ name: 'sessionPolicyId', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryLatePolicyViewDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  async readLate(
    @Req() req: RoleScopedRequest,
    @Param('sessionPolicyId', ParseUUIDPipe) sessionPolicyId: string,
  ) {
    return this.late.read(
      await resolveTertiaryActor(this.prisma, req),
      sessionPolicyId,
    );
  }

  @Put('attendance/policies/:sessionPolicyId/late')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Configure or remove late semantics as a new version (no default grace)',
  })
  @ApiParam({ name: 'sessionPolicyId', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryLatePolicyViewDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE.BASE.STALE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async configureLate(
    @Req() req: RoleScopedRequest,
    @Param('sessionPolicyId', ParseUUIDPipe) sessionPolicyId: string,
    @Body() dto: TertiaryConfigureLatePolicyDto,
  ) {
    return this.late.configure(
      await resolveTertiaryActor(this.prisma, req),
      sessionPolicyId,
      dto,
    );
  }

  @Get('analytics/engagement')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Engagement indicators under an approved model (minimum cohort, contestable)',
  })
  @ApiOkResponse({ type: TertiaryEngagementPageDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)',
  })
  async engagementIndicators(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryEngagementQueryDto,
  ) {
    return this.engagement.list(
      await resolveTertiaryActor(this.prisma, req),
      query,
    );
  }
}
