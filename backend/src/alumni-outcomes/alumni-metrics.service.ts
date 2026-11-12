import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MetricDefinitionView,
  MetricReadProjection,
  MetricValueView,
  missingDefinitionElements,
  projectMetricRead,
} from './alumni-metric-definition.helper';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import type {
  AlumniOutcomesActivateMetricDto,
  AlumniOutcomesWithdrawMetricDto,
} from './dto/alumni-outcomes-metric.dto';

const NOT_FOUND_MESSAGE = 'Metric not found.';

/**
 * FR-001 / FR-002 / US-49.1. Activation is all-or-nothing; a read without a
 * complete basis answers NOT_MEASURED (never 0); a correction WITHDRAWS the
 * claim (revocation, not an edit) and the kill switch stops collection.
 */
@Injectable()
export class AlumniMetricsService {
  constructor(private readonly prisma: PrismaService) {}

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
      recordAlumniOutcomesSignal('alumni_metric_not_measured_total', 'activation_denied');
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
        await auditAlumniOutcomes(tx, ctx, 'alumni.metric.activated', {
          type: 'alumni_metric_definition',
          id: row.id,
        }, { version: row.version });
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
    const def = await this.prisma.alumni_metric_definitions.findFirst({
      where: { ...leafWhere(ctx), id: metricId },
    });
    if (!def) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, NOT_FOUND_MESSAGE);
    }
    const value = await this.prisma.alumni_metric_values.findFirst({
      where: { ...leafWhere(ctx), metric_id: metricId },
      orderBy: [{ as_of: 'desc' }, { id: 'desc' }],
    });
    const valueView: MetricValueView | null = value
      ? {
          numerator: value.numerator?.toString() ?? null,
          denominator: value.denominator?.toString() ?? null,
          nonresponse_count: value.nonresponse_count,
          cohort_size: value.cohort_size,
          source_evidence_ref: value.source_evidence_ref,
          nonresponse_evidence_ref: value.nonresponse_evidence_ref,
        }
      : null;
    const projection = projectMetricRead(def as MetricDefinitionView, valueView);
    if (projection.completeness === 'NOT_MEASURED') {
      recordAlumniOutcomesSignal('alumni_metric_not_measured_total', 'read');
    }
    if (projection.suppressed) {
      recordAlumniOutcomesSignal('alumni_report_suppressed_total', 'min_cohort');
    }
    return { id: def.id, as_of: value?.as_of ?? null, ...projection };
  }

  /** Correction withdraws the claim: state flips, values are never edited. */
  async withdraw(
    ctx: AlumniOutcomesContext,
    metricId: string,
    dto: AlumniOutcomesWithdrawMetricDto,
  ): Promise<{ id: string; state: 'WITHDRAWN'; version: number }> {
    return this.transition(ctx, metricId, dto.expected_version, {
      state: 'WITHDRAWN',
      withdrawn_at: new Date(),
      withdrawal_reason: dto.reason_code,
      correction_ref: dto.correction_ref,
    }, 'alumni.metric.withdrawn', { reason_code: dto.reason_code }).then(
      (version) => ({ id: metricId, state: 'WITHDRAWN' as const, version }),
    );
  }

  /** Contain: engaging the kill switch stops collection and disclosure. */
  async engageKillSwitch(
    ctx: AlumniOutcomesContext,
    metricId: string,
    expectedVersion: number,
  ): Promise<{ id: string; kill_switch_engaged: true; version: number }> {
    const version = await this.transition(ctx, metricId, expectedVersion, {
      kill_switch_engaged: true,
    }, 'alumni.metric.kill_switch_engaged', {});
    return { id: metricId, kill_switch_engaged: true, version };
  }

  /** Compare-and-set on version inside one transaction with its audit. */
  private async transition(
    ctx: AlumniOutcomesContext,
    metricId: string,
    expectedVersion: number,
    data: Record<string, unknown>,
    action: string,
    changes: Record<string, unknown>,
  ): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.alumni_metric_definitions.updateMany({
        where: { ...leafWhere(ctx), id: metricId, version: expectedVersion },
        data: { ...data, version: expectedVersion + 1, updated_at: new Date() },
      });
      if (result.count !== 1) {
        const exists = await tx.alumni_metric_definitions.count({
          where: { ...leafWhere(ctx), id: metricId },
        });
        if (exists === 0) {
          throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, NOT_FOUND_MESSAGE);
        }
        throw new DomainException(
          ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT,
          'The metric changed; reload and retry.',
        );
      }
      await auditAlumniOutcomes(tx, ctx, action, {
        type: 'alumni_metric_definition',
        id: metricId,
      }, { ...changes, version: expectedVersion + 1 });
      return expectedVersion + 1;
    });
  }
}
