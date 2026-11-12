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
import {
  TertiaryIssueNoticeDto,
  TertiaryNoticeDeliveryPageDto,
  TertiaryNoticeViewDto,
  TertiaryWithdrawNoticeDto,
} from './dto/tertiary-notices.dto';
import {
  TertiaryDecideExcuseDto,
  TertiaryExcuseEvidenceViewDto,
  TertiaryExcuseOutcomeViewDto,
  TertiaryRequestExcuseDto,
} from './dto/tertiary-excuses.dto';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryNoticesService } from './tertiary-notices.service';
import { TertiaryExcusesService } from './tertiary-excuses.service';

/** FR-002/FR-003 advisory notices and FR-004 absence excuses (feature 86). */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope' })
@ApiNotFoundResponse({ description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)' })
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
  @ApiOperation({ summary: 'Issue an advisory notice (or an attributable correction); never a decision' })
  @ApiCreatedResponse({ type: TertiaryNoticeViewDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.POLICY.MISSING or TERTIARY_ATTENDANCE.BASE.STALE' })
  async issueNotice(@Req() req: RoleScopedRequest, @Body() dto: TertiaryIssueNoticeDto) {
    return this.notices.issue(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Post('notices/:id/withdrawal')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Withdraw an issued notice; pending deliveries stop' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TertiaryNoticeViewDto })
  async withdrawNotice(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryWithdrawNoticeDto,
  ) {
    return this.notices.withdraw(await resolveTertiaryActor(this.prisma, req), id, dto);
  }

  @Get('notices/:id/deliveries')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Per-channel delivery state and denial code (no message body)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryNoticeDeliveryPageDto })
  async deliveries(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAttendanceDecisionPageQueryDto,
  ) {
    return this.notices.deliveries(await resolveTertiaryActor(this.prisma, req), id, query);
  }

  @Post('excuses')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request an absence excuse; health evidence is stored quarantined' })
  @ApiCreatedResponse({ type: TertiaryExcuseOutcomeViewDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.POLICY.MISSING' })
  async requestExcuse(@Req() req: RoleScopedRequest, @Body() dto: TertiaryRequestExcuseDto) {
    return this.excuses.request(await resolveTertiaryActor(this.prisma, req), dto);
  }

  @Post('excuses/:id/decision')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Decide an excuse (operational outcome; append-only versions)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TertiaryExcuseOutcomeViewDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE.EVIDENCE.PENDING or TERTIARY_ATTENDANCE.BASE.STALE' })
  async decideExcuse(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryDecideExcuseDto,
  ) {
    return this.excuses.decide(await resolveTertiaryActor(this.prisma, req), id, dto);
  }

  @Get('excuses/:id')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Operational outcome of an excuse (lecturer view, no evidence)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryExcuseOutcomeViewDto })
  async excuseOutcome(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.excuses.outcome(await resolveTertiaryActor(this.prisma, req), id);
  }

  @Get('excuses/:id/evidence')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Restricted excuse evidence (health-evidence reviewer only; audited)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TertiaryExcuseEvidenceViewDto })
  async excuseEvidence(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.excuses.evidence(await resolveTertiaryActor(this.prisma, req), id);
  }
}
