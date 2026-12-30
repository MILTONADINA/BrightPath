import { ApiTertiaryRefusals } from './tertiary-refusals-api.decorator';
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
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
  TertiaryAppealViewDto,
  TertiaryDecideAppealDto,
  TertiaryDecideExceptionDto,
  TertiaryExceptionViewDto,
  TertiaryFileAppealDto,
  TertiaryRequestExceptionDto,
} from './dto/tertiary-exceptions-appeals.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryExceptionsService } from './tertiary-exceptions.service';
import { TertiaryAppealsService } from './tertiary-appeals.service';

/** FR-008 academic exceptions and the appeal path of feature 86. */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
})
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryAttendanceExceptionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exceptions: TertiaryExceptionsService,
    private readonly appeals: TertiaryAppealsService,
  ) {}

  @Post('exceptions')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request a bounded, expiring academic exception' })
  @ApiCreatedResponse({ type: TertiaryExceptionViewDto })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE.POLICY.MISSING or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiTertiaryRefusals(400, 404)
  async requestException(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryRequestExceptionDto,
  ) {
    return this.exceptions.request(
      await resolveTertiaryActor(this.prisma, req),
      dto,
    );
  }

  @Post('exceptions/:id/decision')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Approve or reject an exception (separation of duties enforced)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TertiaryExceptionViewDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED, TERTIARY_ATTENDANCE.BASE.STALE or TERTIARY_ATTENDANCE.STATE.CONFLICT',
  })
  @ApiTertiaryRefusals(400)
  async decideException(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryDecideExceptionDto,
  ) {
    return this.exceptions.decide(
      await resolveTertiaryActor(this.prisma, req),
      id,
      dto,
    );
  }

  @Post('appeals')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'File an appeal against a decision, exception decision or notice',
  })
  @ApiCreatedResponse({ type: TertiaryAppealViewDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.BASE.STALE' })
  async fileAppeal(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryFileAppealDto,
  ) {
    return this.appeals.file(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Post('appeals/:id/decision')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record an appeal outcome version (reviewer is not the decider)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TertiaryAppealViewDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
  })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.BASE.STALE' })
  async decideAppeal(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryDecideAppealDto,
  ) {
    return this.appeals.decide(
      await resolveTertiaryActor(this.prisma, req),
      id,
      dto,
    );
  }
}
