import type { OutcomeRunner } from './alumni-outcome-act.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MetricDefinitionView,
  MetricReadProjection,
  MetricValueView,
  projectMetricRead,
} from './alumni-metric-definition.helper';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import type { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';

const NOT_FOUND_MESSAGE = 'Metric not found.';

/** Body of AlumniMetricsService.read: NOT_MEASURED (never 0) without a complete basis. */
export async function readAlumniMetric(
  prisma: PrismaService,
  evidence: GovernedAlumniEvidenceService,
  ctx: AlumniOutcomesContext,
  metricId: string,
): Promise<{ id: string; as_of: Date | null } & MetricReadProjection> {
  const def = await prisma.alumni_metric_definitions.findFirst({
    where: { ...leafWhere(ctx), id: metricId },
  });
  if (!def) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, NOT_FOUND_MESSAGE);
  }
  // Only the row written by the version in force, never the newest row.
  const inForce = await evidence.findInForce(ctx, 'METRIC_VALUES', def.id);
  const value = inForce
    ? await prisma.alumni_metric_values.findFirst({
        where: {
          ...leafWhere(ctx),
          id: inForce.submission_id,
          metric_id: def.id,
        },
      })
    : null;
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
  const read = projectMetricRead(def as MetricDefinitionView, valueView);
  // A withheld version stores no number; say suppressed, not never measured.
  const projection =
    inForce?.state === 'WITHHELD' ? { ...read, suppressed: true } : read;
  if (projection.completeness === 'NOT_MEASURED') {
    recordAlumniOutcomesSignal('alumni_metric_not_measured_total', 'read');
  }
  if (projection.suppressed) {
    recordAlumniOutcomesSignal('alumni_report_suppressed_total', 'min_cohort');
  }
  return { id: def.id, as_of: value?.as_of ?? null, ...projection };
}

/** Compare-and-set on version inside one transaction with its audit. */
export async function transitionAlumniMetric(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  metricId: string,
  expectedVersion: number,
  data: Record<string, unknown>,
  action: string,
  changes: Record<string, unknown>,
  run: OutcomeRunner,
): Promise<number> {
  return prisma.$transaction((tx) =>
    run(
      tx,
      async () => {
        const result = await tx.alumni_metric_definitions.updateMany({
          where: {
            ...leafWhere(ctx),
            id: metricId,
            version: expectedVersion,
          },
          data: {
            ...data,
            version: expectedVersion + 1,
            updated_at: new Date(),
          },
        });
        if (result.count !== 1) {
          const exists = await tx.alumni_metric_definitions.count({
            where: { ...leafWhere(ctx), id: metricId },
          });
          if (exists === 0) {
            throw new DomainException(
              ErrorCode.RESOURCE_NOT_FOUND,
              NOT_FOUND_MESSAGE,
            );
          }
          throw new DomainException(
            ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT,
            'The metric changed; reload and retry.',
          );
        }
        await auditAlumniOutcomes(
          tx,
          ctx,
          action,
          { type: 'alumni_metric_definition', id: metricId },
          { ...changes, version: expectedVersion + 1 },
        );
        return {
          resultId: metricId,
          resultVersion: expectedVersion + 1,
          value: expectedVersion + 1,
        };
      },
      (_resultId, version) => Promise.resolve(version),
    ),
  );
}
