import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryComputeEngagementDto,
  TertiaryEngagementComputationDto,
} from './dto/tertiary-engagement.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryEngagementComputeService } from './tertiary-engagement-compute.service';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';

/** SL-ENGAGE: computes an indicator; reading it stays the feature 86 route. */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiServiceUnavailableResponse({
  description: 'RELEASE_AUTHORITY_UNAVAILABLE: not admitted in this release',
})
@Controller('tertiary/analytics/engagement')
@UseGuards(TertiaryLifecycleRuntimeGuard, SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryEngagementComputeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engagement: TertiaryEngagementComputeService,
  ) {}

  @Post('computations')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Compute a course indicator from recorded attendance',
  })
  @ProjectedResponse(TertiaryEngagementComputationDto, { created: true })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.POLICY.MISSING' })
  async compute(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryComputeEngagementDto,
  ) {
    return this.engagement.compute(
      await resolveTertiaryActor(this.prisma, req),
      dto,
    );
  }
}
