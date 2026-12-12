import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WithdrawalPurgeStep } from './lms-analytics-policy-guard.helper';
import {
  CollectionScope,
  CollectionPolicyStore,
  CollectionVersion,
  CollectionVersionWrite,
} from './analytics-collection-policy.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type VersionRecord = {
  id: string;
  collection_code: string;
  version_no: number;
  state: string;
  policy_ref: string;
  intent_id: string;
};

function toVersion(record: VersionRecord): CollectionVersion {
  return {
    id: record.id,
    collectionCode: record.collection_code,
    versionNo: record.version_no,
    state: record.state === 'ACTIVE' ? 'ACTIVE' : 'WITHDRAWN',
    policyRef: record.policy_ref,
    intentId: record.intent_id,
  };
}

/** Recognition audience marker written when a collection is withdrawn (FR-010). */
export const WITHDRAWN_AUDIENCE = 'COLLECTION_WITHDRAWN';

/**
 * Prisma persistence for the collection policy and its withdrawal purge.
 * service_role bypasses RLS, so every query predicates tenant and school leaf.
 */
@Injectable()
export class AnalyticsCollectionPolicyPrismaStore implements CollectionPolicyStore {
  constructor(private readonly prisma: PrismaService) {}

  async findLatest(
    scope: CollectionScope,
    collectionCode: string,
  ): Promise<CollectionVersion | null> {
    const record =
      await this.prisma.analytics_collection_policy_versions.findFirst({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          collection_code: collectionCode,
        },
        orderBy: { version_no: 'desc' },
      });
    return record ? toVersion(record) : null;
  }

  async findByIntent(
    scope: CollectionScope,
    intentId: string,
  ): Promise<CollectionVersion | null> {
    const record =
      await this.prisma.analytics_collection_policy_versions.findFirst({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          intent_id: intentId,
        },
      });
    return record ? toVersion(record) : null;
  }

  /**
   * One transaction: the version row, the purge plan (dependency order: contests
   * and cues before the values they reference) and the audit row. Withdrawal
   * never deletes an award or its audience history: those are reconciled by an
   * appended audience row (append-only table, FR-010).
   */
  async commitVersion(
    scope: CollectionScope,
    row: CollectionVersionWrite,
    plan: WithdrawalPurgeStep[],
  ): Promise<Record<string, number>> {
    const actions = new Set(plan.map((step) => step.projection));
    const leaf = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    };
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.analytics_collection_policy_versions.create({
          data: {
            id: row.id,
            ...leaf,
            collection_code: row.collectionCode,
            version_no: row.versionNo,
            state: row.state,
            policy_ref: row.policyRef,
            intent_id: row.intentId,
            created_by: row.actorId,
          },
        });
        const purged: Record<string, number> = {};
        if (actions.has('participation_contests')) {
          const r = await tx.participation_contests.deleteMany({ where: leaf });
          purged.participation_contests = r.count;
        }
        if (actions.has('support_cues')) {
          const r = await tx.support_cues.deleteMany({
            where: { ...leaf, source_value_id: { not: null } },
          });
          purged.support_cues = r.count;
        }
        if (actions.has('participation_indicator_values')) {
          const r = await tx.participation_indicator_values.deleteMany({
            where: leaf,
          });
          purged.participation_indicator_values = r.count;
        }
        if (
          actions.has('recognition_awards') ||
          actions.has('recognition_audience_history')
        ) {
          purged.recognition_audience_reconciled = Number(
            await tx.$executeRaw(Prisma.sql`
              INSERT INTO recognition_audience_history
                (tenant_id, organization_id, award_id, audience, permitted_from)
              SELECT a.tenant_id, a.organization_id, a.id, ${WITHDRAWN_AUDIENCE}, now()
              FROM recognition_awards a
              WHERE a.tenant_id = ${scope.tenantId}::uuid
                AND a.organization_id = ${scope.organizationId}::uuid
                AND NOT EXISTS (
                  SELECT 1 FROM recognition_audience_history h
                  WHERE h.tenant_id = a.tenant_id
                    AND h.award_id = a.id
                    AND h.audience = ${WITHDRAWN_AUDIENCE}
                )`),
          );
        }
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            user_id: row.actorId,
            school_id: scope.organizationId,
            action: `analytics.collection.${row.state.toLowerCase()}`,
            resource_type: 'analytics_collection_policy',
            resource_id: row.id,
            changes: {
              collection_code: row.collectionCode,
              version_no: row.versionNo,
              state: row.state,
              policy_ref: row.policyRef,
              purged,
            },
            status: 'success',
          },
        });
        return purged;
      });
    } catch (error) {
      if (this.isUnique(error, 'intent')) {
        throw new Error('INTENT_ALREADY_RECORDED');
      }
      if (this.isUnique(error, 'version')) {
        throw new Error('COLLECTION_VERSION_RACE');
      }
      throw error;
    }
  }

  private isUnique(error: unknown, part: 'intent' | 'version'): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
    if (error.code !== 'P2002') return false;
    const target = JSON.stringify(error.meta?.target ?? '');
    return target.includes(part);
  }
}
