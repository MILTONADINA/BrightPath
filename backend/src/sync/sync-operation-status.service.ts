import { Injectable, NotFoundException } from '@nestjs/common';
import {
  resolveActorOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CHANGED_AUTHORITY_INTENT_STATUS } from './sync-operation-authority.helper';

export type SyncIntentStatus =
  'COMMITTED' | 'PENDING' | 'CONFLICTED' | 'CHANGED_AUTHORITY';

/** Stored intent status → authenticated answer; anything unknown stays PENDING. */
function intentStatusOf(stored: string): SyncIntentStatus {
  if (stored === 'COMMITTED') return 'COMMITTED';
  // FR-013: a terminal refusal with no effect, distinct from committed/pending.
  if (stored === CHANGED_AUTHORITY_INTENT_STATUS) return 'CHANGED_AUTHORITY';
  return 'PENDING';
}

export interface SyncIntentStatusResult {
  intent_id: string;
  status: SyncIntentStatus;
  operation_id: string;
  record_id: string;
  conflict_id?: string;
}

/**
 * School predicate for rows that carry the leaf school: a tenant-wide actor adds
 * nothing; a school-scoped actor sees its own schools plus school-less records.
 */
function schoolClause(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return [];
  return [
    {
      OR: [
        { organization_id: { in: scope.organizationIds } },
        { organization_id: null },
      ],
    },
  ];
}

/**
 * FR-012: authenticated status of one intent, for a client whose send ended
 * INDETERMINATE. It answers only the intent's own principal, inside its tenant
 * and its leaf school; any other principal's intent, another tenant's, an
 * out-of-scope one and a missing one are the identical 404.
 */
@Injectable()
export class SyncOperationStatusService {
  constructor(private readonly prisma: PrismaService) {}

  async status(
    intentId: string,
    tenantId: string,
    userId: string,
    captureSchool?: string,
  ): Promise<SyncIntentStatusResult> {
    const scopeFilter = captureSchool
      ? {
          organization_id: captureSchool,
          operation_id: 'attendance_records.upsert',
        }
      : {
          AND: schoolClause(
            await resolveActorOrganizationScope(this.prisma, tenantId, userId),
          ),
        };
    const where = {
      tenant_id: tenantId,
      intent_id: intentId,
      principal_id: userId,
      ...scopeFilter,
    };
    const intent = await this.prisma.sync_operation_intents.findFirst({
      where,
      select: { status: true, operation_id: true, record_id: true },
    });
    if (intent) {
      return {
        intent_id: intentId,
        status: intentStatusOf(intent.status),
        operation_id: intent.operation_id,
        record_id: intent.record_id,
      };
    }
    const conflict = await this.prisma.sync_conflicts.findFirst({
      where,
      select: { id: true, operation_id: true, record_id: true },
    });
    if (conflict) {
      return {
        intent_id: intentId,
        status: 'CONFLICTED',
        operation_id: conflict.operation_id,
        record_id: conflict.record_id,
        conflict_id: conflict.id,
      };
    }
    throw new NotFoundException('Intent not found');
  }
}
