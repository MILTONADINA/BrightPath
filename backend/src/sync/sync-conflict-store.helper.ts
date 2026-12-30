import { Prisma } from '@prisma/client';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncableTable } from './sync-helper.service';

/** FR-021 domain conflict class per target table (no generic LWW class exists). */
const CONFLICT_CLASS: Record<SyncableTable, string> = {
  attendance_records: 'ATTENDANCE_REGISTER',
  grades: 'GRADE_ENTRY',
  security_rounds: 'SECURITY_ROUND',
  students: 'STUDENT_RECORD',
  classes: 'CLASS_RECORD',
};

export interface ConflictToStore {
  tenantId: string;
  principalId: string;
  organizationId: string | null;
  table: SyncableTable;
  dto: Pick<
    SyncOperationRecordDto,
    'intent_id' | 'operation_id' | 'record_id' | 'base_version'
  >;
  payload: Record<string, unknown>;
  serverVersion: Record<string, unknown> | null;
  serverUpdatedAt: string | null;
}

export interface StoredConflict {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  principal_id: string;
  intent_id: string;
  operation_id: string;
  record_id: string;
  conflict_class: string;
  authored_version: Prisma.JsonValue;
  server_version: Prisma.JsonValue | null;
  server_updated_at: Date | null;
  created_at: Date;
}

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/**
 * Persists the conflict as an append-only record retaining BOTH versions. One
 * conflict per (tenant, intent): a replay finds the first record (ZERO_OR_ONE).
 * Runs after the operation's own transaction rolled back, so a conflicted
 * intent leaves no claim and no partial write behind.
 */
export async function persistOperationConflict(
  db: JoinableDbClient,
  c: ConflictToStore,
): Promise<StoredConflict> {
  await db.sync_conflicts.createMany({
    data: [
      {
        tenant_id: c.tenantId,
        organization_id: c.organizationId,
        principal_id: c.principalId,
        intent_id: c.dto.intent_id,
        operation_id: c.dto.operation_id,
        record_id: c.dto.record_id,
        conflict_class: CONFLICT_CLASS[c.table],
        authored_version: json({
          base_version: c.dto.base_version ?? null,
          payload: c.payload,
        }),
        server_version: c.serverVersion ? json(c.serverVersion) : undefined,
        server_updated_at: c.serverUpdatedAt
          ? new Date(c.serverUpdatedAt)
          : null,
      },
    ],
    skipDuplicates: true,
  });
  return findConflictByIntent(db, c.tenantId, c.dto.intent_id);
}

/** The stored conflict of one intent; present because persist ran just before. */
async function findConflictByIntent(
  db: JoinableDbClient,
  tenantId: string,
  intentId: string,
): Promise<StoredConflict> {
  return db.sync_conflicts.findFirstOrThrow({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
}

/** Stored conflict of an intent, or null (replay check before any write). */
export function readConflictByIntent(
  db: JoinableDbClient,
  tenantId: string,
  intentId: string,
): Promise<StoredConflict | null> {
  return db.sync_conflicts.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
}
