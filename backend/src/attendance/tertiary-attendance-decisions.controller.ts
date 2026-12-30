import { ApiTertiaryRefusals } from './tertiary-refusals-api.decorator';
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
  TertiaryExamEligibilityQueryDto,
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryProjectionQueryDto,
  TertiaryRecordEligibilityDecisionDto,
} from './dto/tertiary-attendance-decisions.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryEligibilityService } from './tertiary-eligibility.service';
import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';
import * as Docs from './tertiary-attendance-decisions.controller.swagger';

/**
 * BPB-TERTIARY-ATTENDANCE-DECISIONS: projections, eligibility decisions and
 * the exam-registration eligibility check (FR-001, FR-007). None of these is
 * in the FIRST_SCHOOL_PORTAL_V1 manifest; reaching a route grants nothing and
 * each operation needs its own capability grant.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(Docs.CONTROLLER_UNAUTHORIZED)
@ApiForbiddenResponse(Docs.CONTROLLER_FORBIDDEN)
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
  @ApiOperation(Docs.PROJECTION_OPERATION)
  @ApiOkResponse(Docs.PROJECTION_OK)
  @ApiNotFoundResponse(Docs.PROJECTION_NOT_FOUND)
  async projection(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryProjectionQueryDto,
  ) {
    return this.eligibility.projection(
      await resolveTertiaryActor(this.prisma, req),
      query,
    );
  }

  @Post('attendance/eligibility-decisions')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(Docs.RECORD_OPERATION)
  @ApiCreatedResponse(Docs.RECORD_CREATED)
  @ApiConflictResponse(Docs.RECORD_CONFLICT)
  @ApiTertiaryRefusals(400)
  async record(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryRecordEligibilityDecisionDto,
  ) {
    return this.eligibility.record(
      await resolveTertiaryActor(this.prisma, req),
      dto,
    );
  }

  @Get('attendance/eligibility-decisions/:id/history')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(Docs.HISTORY_OPERATION)
  @ApiParam(Docs.HISTORY_PARAM_ID)
  @ApiOkResponse(Docs.HISTORY_OK)
  @ApiNotFoundResponse(Docs.HISTORY_NOT_FOUND)
  async history(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAttendanceDecisionPageQueryDto,
  ) {
    return this.eligibility.history(
      await resolveTertiaryActor(this.prisma, req),
      id,
      query,
    );
  }

  @Get('exams/:id/eligibility')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(Docs.EXAM_ELIGIBILITY_OPERATION)
  @ApiParam(Docs.EXAM_ELIGIBILITY_PARAM_ID)
  @ApiOkResponse(Docs.EXAM_ELIGIBILITY_OK)
  @ApiConflictResponse(Docs.EXAM_ELIGIBILITY_CONFLICT)
  @ApiNotFoundResponse(Docs.EXAM_ELIGIBILITY_NOT_FOUND)
  async examEligibility(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryExamEligibilityQueryDto,
  ) {
    return this.exams.check(
      await resolveTertiaryActor(this.prisma, req),
      id,
      query,
    );
  }
}
