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
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import * as noticeDtos from './dto/tertiary-notices.dto';
import * as excuseDtos from './dto/tertiary-excuses.dto';
import { TERTIARY_ATTENDANCE_ROUTE_ROLES } from './tertiary-attendance-decisions.helper';
import { TertiaryNoticesService } from './tertiary-notices.service';
import { TertiaryExcusesService } from './tertiary-excuses.service';
import * as doc from './tertiary-attendance-notices.controller.swagger';
import * as routes from './tertiary-attendance-notices.controller.routes';

/** FR-002/FR-003 advisory notices and FR-004 absence excuses (feature 86). */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryAttendanceNoticesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: TertiaryNoticesService,
    private readonly excuses: TertiaryExcusesService,
  ) {}

  @Post('notices')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(doc.ISSUE_NOTICE_OPERATION)
  @ApiCreatedResponse(doc.NOTICE_CREATED)
  @ApiConflictResponse(doc.ISSUE_NOTICE_CONFLICT)
  async issueNotice(
    @Req() req: RoleScopedRequest,
    @Body() dto: noticeDtos.TertiaryIssueNoticeDto,
  ) {
    return routes.issueNotice(this.notices, this.prisma, req, dto);
  }

  @Post('notices/:id/withdrawal')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(doc.WITHDRAW_NOTICE_OPERATION)
  @ApiParam(doc.ID_PARAM)
  @ApiCreatedResponse(doc.NOTICE_CREATED)
  @ApiTertiaryRefusals(409)
  async withdrawNotice(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: noticeDtos.TertiaryWithdrawNoticeDto,
  ) {
    return routes.withdrawNotice(this.notices, this.prisma, req, id, dto);
  }

  @Get('notices/:id/deliveries')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(doc.DELIVERIES_OPERATION)
  @ApiParam(doc.ID_PARAM)
  @ApiOkResponse(doc.DELIVERIES_OK)
  async deliveries(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAttendanceDecisionPageQueryDto,
  ) {
    return routes.deliveries(this.notices, this.prisma, req, id, query);
  }

  @Post('excuses')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(doc.REQUEST_EXCUSE_OPERATION)
  @ApiCreatedResponse(doc.EXCUSE_CREATED)
  @ApiConflictResponse(doc.REQUEST_EXCUSE_CONFLICT)
  @ApiTertiaryRefusals(400)
  async requestExcuse(
    @Req() req: RoleScopedRequest,
    @Body() dto: excuseDtos.TertiaryRequestExcuseDto,
  ) {
    return routes.requestExcuse(this.excuses, this.prisma, req, dto);
  }

  @Post('excuses/:id/decision')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(doc.DECIDE_EXCUSE_OPERATION)
  @ApiParam(doc.ID_PARAM)
  @ApiCreatedResponse(doc.EXCUSE_CREATED)
  @ApiConflictResponse(doc.DECIDE_EXCUSE_CONFLICT)
  @ApiTertiaryRefusals(400)
  async decideExcuse(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: excuseDtos.TertiaryDecideExcuseDto,
  ) {
    return routes.decideExcuse(this.excuses, this.prisma, req, id, dto);
  }

  @Get('excuses/:id')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(doc.EXCUSE_OUTCOME_OPERATION)
  @ApiParam(doc.ID_PARAM)
  @ApiOkResponse(doc.EXCUSE_OUTCOME_OK)
  async excuseOutcome(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return routes.excuseOutcome(this.excuses, this.prisma, req, id);
  }

  @Get('excuses/:id/evidence')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation(doc.EXCUSE_EVIDENCE_OPERATION)
  @ApiParam(doc.ID_PARAM)
  @ApiOkResponse(doc.EXCUSE_EVIDENCE_OK)
  async excuseEvidence(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return routes.excuseEvidence(this.excuses, this.prisma, req, id);
  }
}
