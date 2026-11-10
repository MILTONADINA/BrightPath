import {
  Body,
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
import { AnalyticsRiskService } from './analytics-risk.service';
import { BulkRiskScoreDto } from './dto/bulk-risk-score.dto';
import { RiskAlertsQueryDto } from './dto/predictive-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { toReviewRequiredScoreCue } from './legacy-risk-cue.helper';
import { assertAnalyticsResponseShape } from './lms-analytics-policy-guard.helper';

const RISK_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.COUNSELOR,
  UserRole.TEACHER,
  UserRole.HOD,
] as const;

/** Risk-alert listing and per-student / bulk risk-score calculation. */
@ApiTags('Risk Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/risk')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsRiskController {
  constructor(private readonly service: AnalyticsRiskService) {}

  @Get('alerts')
  @Roles(...RISK_ROLES)
  @ApiOperation({
    summary: 'List student risk alerts (status/severity filter)',
  })
  listAlerts(
    @Query() query: RiskAlertsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listAlerts(
      req.user.sub,
      query.status,
      query.severity,
      analyticsAccessContext(req),
      { limit: query.limit, after: query.after },
    );
  }

  @Post('calculate/:studentId')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: "Compute a student's risk score from real signals" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  calculate(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service
      .calculate(req.user.sub, studentId, analyticsAccessContext(req))
      .then((row) =>
        assertAnalyticsResponseShape(
          toReviewRequiredScoreCue(row),
          'analytics.risk.calculate',
        ),
      );
  }

  @Post('calculate-bulk')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Compute risk scores for a set of students' })
  calculateBulk(@Body() dto: BulkRiskScoreDto, @Req() req: RoleScopedRequest) {
    // FR-007/FR-002: each row is a review-required cue, never a risk level.
    return this.service
      .calculateBulk(req.user.sub, dto.studentIds, analyticsAccessContext(req))
      .then((rows) =>
        assertAnalyticsResponseShape(
          rows.map(toReviewRequiredScoreCue),
          'analytics.risk.calculate-bulk',
        ),
      );
  }
}
