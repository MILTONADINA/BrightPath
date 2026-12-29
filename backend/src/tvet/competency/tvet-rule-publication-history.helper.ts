import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PRODUCER_APPROVER_FAMILY,
  refusingProducerApprovers,
  producerRefusal,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';

const historyLogger = new Logger('CompetencyRuleHistory');

export interface RulePublicationHistoryQuery {
  programmeId: string;
  ruleKey: string;
  /** Exclusive version cursor, descending within one rule stream. */
  beforeVersion?: number;
  limit?: number;
}
export interface RulePublicationHistoryRow {
  id: string;
  rule_key: string;
  version_no: number;
  accreditor_ref: string;
  definition: Prisma.JsonValue;
  approved_by: string | null;
  approved_at: Date | null;
  certification_rule_version_id: string | null;
  author_id: string | null;
  effective_from: Date | null;
  effective_until: Date | null;
  supersedes: string | null;
}

/**
 * J160 reviewer history, not a replacement for the exact rule pinned to an
 * evaluation. Pattern: alumni-journeys.service.ts:27-65 (bounded retained view).
 * The caller must supply its server-resolved tenant and operational leaf scope.
 * This internal projection neither mounts an operation nor admits a release.
 */
export async function listCompetencyRulePublications<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  query: RulePublicationHistoryQuery,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
) {
  if (
    !(await approvers.isNamedApprover(
      ctx.organizationId,
      PRODUCER_APPROVER_FAMILY.competency_rule_versions,
      ctx.actorId,
    ))
  ) {
    historyLogger.warn(
      'rule history denied code=PRODUCER.NAMED_APPROVER.REQUIRED',
    );
    throw new ForbiddenException({
      code: 'PRODUCER.NAMED_APPROVER.REQUIRED',
      message:
        'Invite and name an institution approver for this policy family.',
    });
  }
  if (
    !query.ruleKey.trim() ||
    (query.beforeVersion !== undefined &&
      (!Number.isInteger(query.beforeVersion) || query.beforeVersion < 1))
  ) {
    producerRefusal('COMPETENCY.RULE.HISTORY_QUERY_INVALID');
  }
  const limit =
    query.limit !== undefined && Number.isFinite(query.limit)
      ? Math.min(Math.max(Math.floor(query.limit), 1), 100)
      : 25;
  // A rule key has its own version stream; never page across multiple keys
  // with only a version cursor.
  return store.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<RulePublicationHistoryRow[]>(Prisma.sql`
      SELECT id, rule_key, version_no, accreditor_ref, definition, approved_by, approved_at,
        certification_rule_version_id, author_id, effective_from, effective_until, supersedes
      FROM public.competency_rule_versions
      WHERE tenant_id = ${ctx.tenantId}::uuid AND organization_id = ${ctx.organizationId}::uuid
        AND program_id = ${query.programmeId}::uuid
        AND rule_key = ${query.ruleKey}
        AND (${query.beforeVersion ?? null}::integer IS NULL OR version_no < ${query.beforeVersion ?? null}::integer)
      ORDER BY version_no DESC, id ASC LIMIT ${limit + 1}`);
    const data = rows.slice(0, limit);
    return {
      data,
      next_cursor:
        rows.length > limit ? data[data.length - 1].version_no : null,
    };
  });
}
