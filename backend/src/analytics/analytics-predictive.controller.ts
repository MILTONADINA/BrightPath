import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AnalyticsPredictiveService } from './analytics-predictive.service';
import { AnalyticsListsService } from './analytics-lists.service';
import {
  GradeTrendsQueryDto,
  PolicyTemplatesQueryDto,
  RecentAlertsQueryDto,
} from './dto/predictive-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { analyticsAccessContext } from './analytics-access-scope.helper';

const STAFF_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.COUNSELOR,
  UserRole.TEACHER,
  UserRole.HOD,
] as const;

const POLICY_ROLES = [
  UserRole.OWNER,
  UserRole.ORG_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

/** Predictive student reads plus dashboard alert-feed and policy-template lists. */
@ApiTags('Predictive Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsPredictiveController {
  constructor(
    private readonly predictive: AnalyticsPredictiveService,
    private readonly lists: AnalyticsListsService,
  ) {}

  @Get('alerts/recent')
  @Roles(...STAFF_ROLES)
  @ApiOperation({ summary: 'Recent dashboard alerts feed' })
  recentAlerts(
    @Query() query: RecentAlertsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lists.recentAlerts(
      req.user.sub,
      query.limit,
      analyticsAccessContext(req),
    );
  }

  @Get('policy-templates')
  @Roles(...POLICY_ROLES)
  @ApiOperation({ summary: 'Configured policy templates (category filter)' })
  policyTemplates(
    @Query() query: PolicyTemplatesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lists.policyTemplates(
      req.user.sub,
      query.category,
      analyticsAccessContext(req),
    );
  }

  @Get('grades/trends/:studentId')
  @Roles(...STAFF_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's per-month grade trends" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  gradeTrends(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: GradeTrendsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.predictive.gradeTrends(
      req.user.sub,
      studentId,
      query.periods,
      analyticsAccessContext(req),
    );
  }

  @Get('attendance/patterns/:studentId')
  @Roles(...STAFF_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's attendance pattern" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  attendancePatterns(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.predictive.attendancePatterns(
      req.user.sub,
      studentId,
      analyticsAccessContext(req),
    );
  }

  @Post('attendance/detect-patterns/:studentId')
  @HttpCode(HttpStatus.OK)
  @Roles(...STAFF_ROLES)
  @ApiOperation({ summary: "Recompute a student's attendance pattern" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  detectPatterns(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.predictive.detectPatterns(
      req.user.sub,
      studentId,
      analyticsAccessContext(req),
    );
  }
}
