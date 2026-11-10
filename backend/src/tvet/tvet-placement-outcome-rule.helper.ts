import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAssessmentSchema } from './tvet-placement-assessment-schema.helper';

export interface OutcomeRuleGap {
  component_key: string;
  role: string | null;
  reason:
    | 'missing_outcome'
    | 'no_pass_rule'
    | 'not_passing'
    | 'disputed_entry'
    | 'not_started';
}

type RuleComponent = Awaited<
  ReturnType<typeof requireAssessmentSchema>
>['components'][number];

function passes(component: RuleComponent, outcome: string): boolean | null {
  if (component.scale_kind === 'categorical') {
    const passing = component.passing_values;
    if (!Array.isArray(passing) || passing.length === 0) return null;
    return passing.includes(outcome);
  }
  if (component.passing_min === null) return null;
  return new Prisma.Decimal(outcome).gte(component.passing_min);
}

/**
 * Pure evaluation of the approved schema's own completion rule: every
 * component must have a recorded outcome from every role it requires, carry a
 * passing rule, and every recorded outcome must meet it. No date, count of
 * days, average or weight takes part.
 */
export function completionRuleGaps(
  components: RuleComponent[],
  recorded: Array<{ component_key: string; role: string; outcome: string }>,
): OutcomeRuleGap[] {
  const gaps: OutcomeRuleGap[] = [];
  for (const component of components) {
    const roles = Array.isArray(component.required_roles)
      ? (component.required_roles as string[])
      : [];
    for (const role of roles) {
      const row = recorded.find(
        (r) => r.component_key === component.component_key && r.role === role,
      );
      if (!row) {
        gaps.push({
          component_key: component.component_key,
          role,
          reason: 'missing_outcome',
        });
        continue;
      }
      const ok = passes(component, row.outcome);
      if (ok === null) {
        gaps.push({
          component_key: component.component_key,
          role,
          reason: 'no_pass_rule',
        });
      } else if (!ok) {
        gaps.push({
          component_key: component.component_key,
          role,
          reason: 'not_passing',
        });
      }
    }
  }
  return gaps;
}

/**
 * Everything that must hold for a `completed` decision: the placement was
 * started, the approved schema's rule is met by recorded outcomes of the
 * current schema version, and no log entry of the placement is under an open
 * or upheld dispute. Returns the gaps and the snapshot the decision rests on.
 */
export async function evaluateCompletion(
  prisma: PrismaService,
  args: { tenantId: string; placementId: string; programId: string },
) {
  const { tenantId, placementId } = args;
  const schema = await requireAssessmentSchema(
    prisma,
    tenantId,
    args.programId,
  );
  const [start, recorded, openDispute, upheldDispute] = await Promise.all([
    prisma.placement_starts.findFirst({
      where: { tenant_id: tenantId, placement_id: placementId },
      select: { id: true },
    }),
    prisma.placement_assessment_components.findMany({
      where: {
        tenant_id: tenantId,
        placement_id: placementId,
        schema_id: schema.id,
      },
      select: { component_key: true, role: true, outcome: true },
      take: 250,
    }),
    prisma.placement_log_disputes.findFirst({
      where: {
        tenant_id: tenantId,
        resolutions: { none: {} },
        attachment_logbooks: { attachment_id: placementId },
      },
      select: { id: true },
    }),
    prisma.placement_log_disputes.findFirst({
      where: {
        tenant_id: tenantId,
        resolutions: { some: { outcome: 'upheld' } },
        attachment_logbooks: {
          attachment_id: placementId,
          superseding_entries: { none: {} },
        },
      },
      select: { id: true },
    }),
  ]);
  const gaps = completionRuleGaps(schema.components, recorded);
  if (!start) {
    gaps.push({ component_key: '*', role: null, reason: 'not_started' });
  }
  if (openDispute || upheldDispute) {
    gaps.push({ component_key: '*', role: null, reason: 'disputed_entry' });
  }
  return {
    gaps,
    snapshot: {
      schema_version: schema.schema_version,
      accreditor_ref: schema.accreditor_ref,
      recorded_outcomes: recorded.length,
    },
    schemaVersion: schema.schema_version,
  };
}
