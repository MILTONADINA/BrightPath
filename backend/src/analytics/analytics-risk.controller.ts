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
  ApiResponse,
} from '@nestjs/swagger';
import { AnalyticsRiskService } from './analytics-risk.service';
import { BulkRiskScoreDto } from './dto/bulk-risk-score.dto';
import { RiskAlertsQueryDto } from './dto/predictive-query.dto';
import { RiskAlertPageDto } from './dto/analytics-page-response.dto';
import { StudentRiskScoreDto } from './dto/risk-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { analyticsAccessContext } from './analytics-access-scope.helper';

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
    description:
      'Keyset-paginated: returns `{data, meta}`; pass `meta.nextCursor` as `after`.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page of risk alerts {data, meta}',
    type: RiskAlertPageDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid limit, filter or cursor' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role not permitted' })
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
  @ApiResponse({
    status: 200,
    description: 'The computed risk score',
    type: StudentRiskScoreDto,
  })
  @ApiResponse({ status: 400, description: 'studentId is not a UUID' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Role or school scope not permitted',
  })
  @ApiResponse({ status: 404, description: 'Student not found' })
  calculate(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.calculate(
      req.user.sub,
      studentId,
      analyticsAccessContext(req),
    );
  }

  @Post('calculate-bulk')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Compute risk scores for a set of students' })
  @ApiResponse({
    status: 200,
    description: 'One risk score per student',
    type: [StudentRiskScoreDto],
  })
  @ApiResponse({ status: 400, description: 'Invalid studentIds' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Role or school scope not permitted',
  })
  @ApiResponse({ status: 404, description: 'Student not found' })
  calculateBulk(@Body() dto: BulkRiskScoreDto, @Req() req: RoleScopedRequest) {
    return this.service.calculateBulk(
      req.user.sub,
      dto.studentIds,
      analyticsAccessContext(req),
    );
  }
}
