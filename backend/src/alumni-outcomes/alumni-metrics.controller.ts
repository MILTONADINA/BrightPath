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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { outcomeReplayView } from './alumni-outcome-act.helper';
import {
  killSwitchRunner,
  withdrawRunner,
} from './alumni-metric-runners.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { StoredSchoolCapabilityGuard } from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniMetricsService } from './alumni-metrics.service';
import {
  AlumniOutcomesActivateMetricDto,
  AlumniOutcomesKillSwitchDto,
  AlumniOutcomesScopeQueryDto,
  AlumniOutcomesWithdrawMetricDto,
} from './dto/alumni-outcomes-metric.dto';
import {
  AlumniOutcomesMetricKillSwitchDto,
  AlumniOutcomesMetricReadDto,
  AlumniOutcomesMetricWithdrawnDto,
} from './dto/alumni-outcomes-response.dto';
import { AlumniOutcomesMetricActivatedDto } from './dto/alumni-outcomes-command-response.dto';

const ROW = 'BP-BLUEPRINT-0726-001' as const;

@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni/outcomes/metrics')
@UseGuards(
  SupabaseGuard,
  AlumniOutcomesActivationGuard,
  StoredSchoolCapabilityGuard,
)
export class AlumniMetricsController {
  constructor(private readonly metrics: AlumniMetricsService) {}

  @Post()
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({
    summary: 'Activate a metric definition (FR-001); every element required',
  })
  @ApiResponse({
    status: 201,
    type: AlumniOutcomesMetricActivatedDto,
    description: 'Metric active',
  })
  activate(
    @Body() dto: AlumniOutcomesActivateMetricDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.metrics.activate(ctx, dto);
  }

  @Get(':metricId')
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_READ })
  @ApiOperation({
    summary:
      'Read one metric with completeness label (NOT_MEASURED when unsupported)',
  })
  @ApiParam({ name: 'metricId', format: 'uuid' })
  @ApiOkResponse({ type: AlumniOutcomesMetricReadDto })
  read(
    @Param('metricId', ParseUUIDPipe) metricId: string,
    @Query() query: AlumniOutcomesScopeQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesMetricReadDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.metrics.read(ctx, metricId);
  }

  @Post(':metricId/withdraw')
  @ReplayedThrough(outcomeReplayView('METRIC_WITHDRAW', CAP.METRIC_WITHDRAW))
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_WITHDRAW })
  @ApiOperation({
    summary:
      'Withdraw an unsupported claim after correction (revocation, not edit)',
  })
  @ApiParam({ name: 'metricId', format: 'uuid' })
  @ApiCreatedResponse({ type: AlumniOutcomesMetricWithdrawnDto })
  withdraw(
    @Param('metricId', ParseUUIDPipe) metricId: string,
    @Body() dto: AlumniOutcomesWithdrawMetricDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesMetricWithdrawnDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.metrics.withdraw(
      ctx,
      metricId,
      dto,
      withdrawRunner(req, ctx, metricId, dto),
    );
  }

  @Post(':metricId/kill-switch')
  @ReplayedThrough(
    outcomeReplayView('METRIC_KILL_SWITCH', CAP.METRIC_KILL_SWITCH),
  )
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_KILL_SWITCH })
  @ApiOperation({ summary: 'Engage the metric kill switch (containment)' })
  @ApiParam({ name: 'metricId', format: 'uuid' })
  @ApiCreatedResponse({ type: AlumniOutcomesMetricKillSwitchDto })
  killSwitch(
    @Param('metricId', ParseUUIDPipe) metricId: string,
    @Body() dto: AlumniOutcomesKillSwitchDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesMetricKillSwitchDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.metrics.engageKillSwitch(
      ctx,
      metricId,
      dto.expected_version,
      killSwitchRunner(req, ctx, metricId, dto),
    );
  }
}
