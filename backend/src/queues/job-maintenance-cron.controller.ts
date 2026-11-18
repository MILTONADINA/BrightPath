import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import {
  CronOperation,
  CronOperationAdmissionGuard,
} from '../common/guards/cron-operation-admission.guard';
import {
  JobScheduleTickService,
  type ScheduleTickResult,
} from './job-schedule-tick.service';
import {
  JobRetentionPurgeService,
  type RetentionPurgeResult,
} from './job-retention-purge.service';
import {
  JobEffectReconcileService,
  type ReconcileResult,
} from './job-effect-reconcile.service';
import {
  JobEffectReconcileResultDto,
  JobRetentionPurgeResultDto,
  JobScheduleTickResultDto,
} from './dto/queue-cron-response.dto';

/**
 * Internal triggers for schedule ticks, retention purge and effect
 * reconciliation (feature 95). Cron secret first, then per-operation profile
 * admission; no route accepts a queue, tenant or operation parameter, and each
 * service bounds its own work per invocation. Excluded from public OpenAPI.
 */
@ApiExcludeController()
@Controller('internal/jobs')
@UseGuards(CronSecretGuard, CronOperationAdmissionGuard)
export class JobMaintenanceCronController {
  constructor(
    private readonly ticks: JobScheduleTickService,
    private readonly retention: JobRetentionPurgeService,
    private readonly reconcile: JobEffectReconcileService,
  ) {}

  @Get('schedule-tick')
  @CronOperation('job-schedule-tick')
  @ApiOkResponse({ type: JobScheduleTickResultDto })
  tick(): Promise<ScheduleTickResult> {
    return this.ticks.tick();
  }

  @Get('retention-purge')
  @CronOperation('job-retention-purge')
  @ApiOkResponse({ type: JobRetentionPurgeResultDto })
  purge(): Promise<RetentionPurgeResult> {
    return this.retention.purge();
  }

  @Get('effect-reconcile')
  @CronOperation('job-effect-reconcile')
  @ApiOkResponse({ type: JobEffectReconcileResultDto })
  reconcileEffects(): Promise<ReconcileResult> {
    return this.reconcile.reconcilePending();
  }
}
