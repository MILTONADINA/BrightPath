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
  ApiCreatedResponse,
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
  TertiaryEligibilityDecisionViewDto,
  TertiaryEligibilityHistoryPageDto,
  TertiaryExamEligibilityQueryDto,
  TertiaryExamEligibilityViewDto,
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryProjectionQueryDto,
  TertiaryProjectionViewDto,
  TertiaryRecordEligibilityDecisionDto,
} from './dto/tertiary-attendance-decisions.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryEligibilityService } from './tertiary-eligibility.service';
import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';

/**
 * BPB-TERTIARY-ATTENDANCE-DECISIONS: projections, eligibility decisions and
 * the exam-registration eligibility check (FR-001, FR-007). None of these is
 * in the FIRST_SCHOOL_PORTAL_V1 manifest; reaching a route grants nothing and
 * each operation needs its own capability grant.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryAttendanceDecisionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility: TertiaryEligibilityService,
    private readonly exams: TertiaryExamEligibilityService,
  ) {}

  @Get('attendance/projections')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Read a learner attendance projection (counts and completeness, never a verdict)',
  })
  @ApiOkResponse({ type: TertiaryProjectionViewDto })
  @ApiNotFoundResponse({ description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)' })
  async projection(@Req() req: RoleScopedRequest, @Query() query: TertiaryProjectionQueryDto) {
    return this.eligibility.projection(await resolveTertiaryActor(this.prisma, req), query);
  }

  @Post('attendance/eligibility-decisions')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record an eligibility decision, override or correction (linked version)',
  })
  @ApiCreatedResponse({ type: TertiaryEligibilityDecisionViewDto })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE.POLICY.MISSING, TERTIARY_ATTENDANCE.EVIDENCE.PENDING, TERTIARY_ATTENDANCE.BASE.STALE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async record(@Req() req: RoleScopedRequest, @Body() dto: TertiaryRecordEligibilityDecisionDto) {
    return this.eligibility.record(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Get('attendance/eligibility-decisions/:id/history')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Append-only decision chain with supersedes links' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryEligibilityHistoryPageDto })
  @ApiNotFoundResponse({ description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)' })
  async history(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAttendanceDecisionPageQueryDto,
  ) {
    return this.eligibility.history(await resolveTertiaryActor(this.prisma, req), id, query);
  }

  @Get('exams/:id/eligibility')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Exam-registration eligibility on the attendance dimension (decision state only)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Exam reference' })
  @ApiOkResponse({ type: TertiaryExamEligibilityViewDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.BASE.STALE' })
  @ApiNotFoundResponse({ description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)' })
  async examEligibility(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryExamEligibilityQueryDto,
  ) {
    return this.exams.check(await resolveTertiaryActor(this.prisma, req), id, query);
  }
}
