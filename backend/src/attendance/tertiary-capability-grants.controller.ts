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
  TertiaryCapabilityGrantPageDto,
  TertiaryCapabilityGrantViewDto,
  TertiaryGrantCapabilityDto,
  TertiaryRevokeCapabilityDto,
} from './dto/tertiary-capability-grant.dto';
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryGrantLifecycleService } from './tertiary-grant-lifecycle.service';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';
import { TertiaryNamedRouteGuard } from './tertiary-named-route.guard';

/**
 * SL-GRANT routes. Reaching one grants nothing: the service requires a person
 * the school named as an approver for capability grants.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiServiceUnavailableResponse({
  description: 'RELEASE_AUTHORITY_UNAVAILABLE: not admitted in this release',
})
@Controller('tertiary/attendance/capability-grants')
@UseGuards(
  TertiaryLifecycleRuntimeGuard,
  SupabaseGuard,
  TertiaryNamedRouteGuard,
)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryCapabilityGrantsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryGrantLifecycleService,
  ) {}

  @Get()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'List the capability grants of the school' })
  @ProjectedResponse(TertiaryCapabilityGrantPageDto)
  async list(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryAttendanceDecisionPageQueryDto,
  ) {
    return this.grants.list(
      await resolveTertiaryActor(this.prisma, req),
      query,
    );
  }

  @Post()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Grant another person one capability for a bounded window',
  })
  @ProjectedResponse(TertiaryCapabilityGrantViewDto, { created: true })
  @ApiConflictResponse({
    description:
      'STATE.CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async grant(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryGrantCapabilityDto,
  ) {
    return this.grants.grant(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Post(':grantId/revocation')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Revoke a grant (append-only, once)' })
  @ApiParam({ name: 'grantId', format: 'uuid' })
  @ProjectedResponse(TertiaryCapabilityGrantViewDto, { created: true })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  async revoke(
    @Req() req: RoleScopedRequest,
    @Param('grantId', ParseUUIDPipe) grantId: string,
    @Body() dto: TertiaryRevokeCapabilityDto,
  ) {
    return this.grants.revoke(
      await resolveTertiaryActor(this.prisma, req),
      grantId,
      dto,
    );
  }
}
