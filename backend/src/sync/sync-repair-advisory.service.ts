import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SERIALIZABLE_TX } from '../common/joined-transaction.helper';
import { SyncRepairAdvisoryDto } from './dto/sync-repair-advisory.dto';

export interface SyncRepairAdvisoryResult {
  advisory_id: string;
  intent_id: string;
  repair_kind: string;
  unsynced_count: number;
  disclosed_rpo: string;
  acknowledged_at: string;
  /** The server records the disclosure; it never promises recovery of lost bytes. */
  recovery_of_lost_bytes: 'NOT_CLAIMED';
}

const SELECT = {
  id: true,
  intent_id: true,
  principal_id: true,
  idempotency_key: true,
  repair_kind: true,
  unsynced_count: true,
  disclosed_rpo: true,
  created_at: true,
} as const;

/**
 * US-57.6 / BP-OFFLINE-REPAIR-001: acknowledges a client repair or reset with
 * the unsynced count and recovery point the client disclosed. ZERO_OR_ONE per
 * (tenant, intent): a replay returns the first advisory; the same intent with
 * different content is the canonical reused-with-different-request refusal.
 * The advisory and its audit row are one transaction. Principal and tenant come
 * from the verified session.
 */
@Injectable()
export class SyncRepairAdvisoryService {
  constructor(private readonly prisma: PrismaService) {}

  acknowledge(
    dto: SyncRepairAdvisoryDto,
    userId: string,
    tenantId: string,
  ): Promise<SyncRepairAdvisoryResult> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.sync_repair_advisories.createMany({
        data: [
          {
            tenant_id: tenantId,
            principal_id: userId,
            intent_id: dto.intent_id,
            idempotency_key: dto.idempotency_key,
            repair_kind: dto.repair_kind,
            unsynced_count: dto.unsynced_count,
            disclosed_rpo: dto.disclosed_rpo,
          },
        ],
        skipDuplicates: true,
      });
      const stored = await tx.sync_repair_advisories.findFirstOrThrow({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
        select: SELECT,
      });
      const sameRequest =
        stored.principal_id === userId &&
        stored.idempotency_key === dto.idempotency_key &&
        stored.repair_kind === dto.repair_kind &&
        stored.unsynced_count === dto.unsynced_count &&
        stored.disclosed_rpo === dto.disclosed_rpo;
      if (!sameRequest) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message: 'This intent is already bound to different request content.',
        });
      }
      if (created.count === 1) {
        // Only the first acknowledgement is audited; a replay adds no row.
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'sync.repair.acknowledge',
            resource_type: 'SyncRepairAdvisory',
            resource_id: stored.id,
            changes: {
              repair_kind: stored.repair_kind,
              unsynced_count: stored.unsynced_count,
            },
            status: 'success',
          },
        });
      }
      return {
        advisory_id: stored.id,
        intent_id: stored.intent_id,
        repair_kind: stored.repair_kind,
        unsynced_count: stored.unsynced_count,
        disclosed_rpo: stored.disclosed_rpo,
        acknowledged_at: stored.created_at.toISOString(),
        recovery_of_lost_bytes: 'NOT_CLAIMED' as const,
      };
    }, SERIALIZABLE_TX);
  }
}
