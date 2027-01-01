import { Injectable } from '@nestjs/common';
import type { OutcomeRunner } from './alumni-outcome-act.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MetricReadProjection,
  missingDefinitionElements,
} from './alumni-metric-definition.helper';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  readAlumniMetric,
  transitionAlumniMetric,
} from './alumni-metrics-state.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import type {
  AlumniOutcomesActivateMetricDto,
  AlumniOutcomesWithdrawMetricDto,
} from './dto/alumni-outcomes-metric.dto';

/**
 * FR-001 / FR-002 / US-49.1. Activation is all-or-nothing; a read without a
 * complete basis answers NOT_MEASURED (never 0); a correction WITHDRAWS the
 * claim (revocation, not an edit) and the kill switch stops collection.
 */
@Injectable()
export class AlumniMetricsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evidence: GovernedAlumniEvidenceService,
  ) {}

  async activate(
    ctx: AlumniOutcomesContext,
    dto: AlumniOutcomesActivateMetricDto,
  ): Promise<{ id: string; state: 'ACTIVE'; version: number }> {
    const { intent_id, organization_id, ...definition } = dto;
    void organization_id;
    const digest = requestDigest(definition);
    const prior = await this.prisma.alumni_metric_definitions.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select: { id: true, version: true, request_digest: true },
    });
    if (assertFaithfulReplay(prior, digest) && prior) {
      return { id: prior.id, state: 'ACTIVE', version: prior.version };
    }
    const missing = missingDefinitionElements(definition);
    if (missing.length > 0) {
      recordAlumniOutcomesSignal(
        'alumni_metric_not_measured_total',
        'activation_denied',
      );
      throw new DomainException(
        ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
        'A metric cannot be activated without every definition element.',
        { missing_elements: missing },
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.alumni_metric_definitions.create({
          data: {
            ...leafWhere(ctx),
            ...definition,
            min_cohort: definition.min_cohort,
            state: 'ACTIVE',
            version: 1,
            kill_switch_engaged: false,
            intent_id,
            request_digest: digest,
            created_by: ctx.actorId,
          },
          select: { id: true, version: true },
        });
        await auditAlumniOutcomes(
          tx,
          ctx,
          'alumni.metric.activated',
          {
            type: 'alumni_metric_definition',
            id: row.id,
          },
          { version: row.version },
        );
        return { id: row.id, state: 'ACTIVE' as const, version: row.version };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.alumni_metric_definitions.findFirst({
        where: { ...leafWhere(ctx), intent_id },
        select: { id: true, version: true, request_digest: true },
      });
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      return { id: raced.id, state: 'ACTIVE', version: raced.version };
    }
  }

  async read(
    ctx: AlumniOutcomesContext,
    metricId: string,
  ): Promise<{ id: string; as_of: Date | null } & MetricReadProjection> {
    return readAlumniMetric(this.prisma, this.evidence, ctx, metricId);
  }

  /** Correction withdraws the claim: state flips, values are never edited. */
  async withdraw(
    ctx: AlumniOutcomesContext,
    metricId: string,
    dto: AlumniOutcomesWithdrawMetricDto,
    run: OutcomeRunner,
  ): Promise<{ id: string; state: 'WITHDRAWN'; version: number }> {
    return transitionAlumniMetric(
      this.prisma,
      ctx,
      metricId,
      dto.expected_version,
      {
        state: 'WITHDRAWN',
        withdrawn_at: new Date(),
        withdrawal_reason: dto.reason_code,
        correction_ref: dto.correction_ref,
      },
      'alumni.metric.withdrawn',
      { reason_code: dto.reason_code },
      run,
    ).then((version) => ({
      id: metricId,
      state: 'WITHDRAWN' as const,
      version,
    }));
  }

  /** Contain: engaging the kill switch stops collection and disclosure. */
  async engageKillSwitch(
    ctx: AlumniOutcomesContext,
    metricId: string,
    expectedVersion: number,
    run: OutcomeRunner,
  ): Promise<{ id: string; kill_switch_engaged: true; version: number }> {
    const version = await transitionAlumniMetric(
      this.prisma,
      ctx,
      metricId,
      expectedVersion,
      {
        kill_switch_engaged: true,
      },
      'alumni.metric.kill_switch_engaged',
      {},
      run,
    );
    return { id: metricId, kill_switch_engaged: true, version };
  }
}
