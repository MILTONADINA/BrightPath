/**
 * Feature 55 GR-07: writes the `evidence_holds` rows the purge and retraction
 * paths read. A hold row is never deleted and only its expiry may change, so a
 * later version or a release ends the earlier non-legal row by expiring it.
 */
import { Prisma } from '@prisma/client';
import {
  contentGuard,
  isFlag,
  isText,
  nullable,
  oneOf,
  storedContent,
} from '../../release-control/governed/governed.content';
import { refusal } from '../../release-control/governed/governed.errors';
import type { SchoolScope } from '../../release-control/governed/governed.ports';
import {
  type DraftRow,
  type GovernedDb,
  governedStore,
} from '../../release-control/governed/governed.stores';
import type { StoredBytesProbe } from './files-stored-bytes.helper';
import { FILE_STATE } from './files-use-states';
import { lockFileObjectState } from './files-use-scope.helper';

export const EVIDENCE_HOLD_FAMILY = 'evidence_hold';

export interface EvidenceHoldContent {
  action: 'PLACE' | 'RELEASE';
  targetType: 'file_object' | 'file_record' | 'conversation_message';
  targetId: string;
  holdRef: string;
  purpose: string;
  legalHold: boolean;
  expiresAt: string | null;
}

export const isEvidenceHoldContent = contentGuard<EvidenceHoldContent>({
  action: oneOf('PLACE', 'RELEASE'),
  targetType: oneOf('file_object', 'file_record', 'conversation_message'),
  targetId: isText,
  holdRef: isText,
  purpose: isText,
  legalHold: isFlag,
  expiresAt: nullable(isText),
});

/** The target must be a record of this school. */
export async function assertHoldTarget(
  db: GovernedDb,
  scope: SchoolScope,
  content: Pick<EvidenceHoldContent, 'targetType' | 'targetId'>,
): Promise<void> {
  const tenant_id = scope.tenantId;
  const organization_id = scope.organizationId;
  let found: unknown;
  if (content.targetType === 'file_object') {
    found = await db.file_objects.findFirst({
      where: { id: content.targetId, tenant_id, organization_id },
      select: { id: true },
    });
  } else if (content.targetType === 'file_record') {
    // A soft-deleted record still has its bytes, so it can be held.
    found = await db.file_records.findFirst({
      where: { id: content.targetId, tenant_id, organization_id },
      select: { id: true },
    });
  } else {
    const message = await db.conversation_messages.findFirst({
      where: { id: content.targetId, tenant_id },
      select: { sender_id: true },
    });
    // A message belongs to its sender's school.
    found = message?.sender_id
      ? await db.profiles.findFirst({
          where: { id: message.sender_id, tenant_id, organization_id },
          select: { id: true },
        })
      : null;
  }
  if (!found) throw refusal('EVIDENCE_HOLD_TARGET_UNKNOWN');
}

/** The hold the lineage currently has in force, if it is a placement. */
export async function holdInForce(
  db: GovernedDb,
  scope: SchoolScope,
  recordKey: string,
): Promise<{ id: string; content: EvidenceHoldContent } | null> {
  const row = await governedStore(db, scope).latestPublished(
    EVIDENCE_HOLD_FAMILY,
    recordKey,
    new Date(),
  );
  const content = row
    ? storedContent(row.content, isEvidenceHoldContent)
    : undefined;
  return row && content?.action === 'PLACE' ? { id: row.id, content } : null;
}

export function assertReleasable(
  current: { content: EvidenceHoldContent } | null,
): void {
  if (!current) throw refusal('EVIDENCE_HOLD_NOTHING_TO_RELEASE');
  if (current.content.legalHold)
    throw refusal('EVIDENCE_HOLD_LEGAL_NOT_RELEASABLE');
}

/**
 * The lock the legacy purge takes on a file record and a retraction takes on a
 * message, so whoever deletes or retracts either sees this hold or ran first.
 */
async function lockNamedRow(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  content: EvidenceHoldContent,
): Promise<void> {
  const id = content.targetId;
  const rows =
    content.targetType === 'file_record'
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM public.file_records
           WHERE id = ${id}::uuid AND tenant_id = ${scope.tenantId}::uuid
             AND organization_id = ${scope.organizationId}::uuid
           FOR UPDATE`
      : // A message has no school column; assertHoldTarget matched its sender's.
        await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM public.conversation_messages
           WHERE id = ${id}::uuid AND tenant_id = ${scope.tenantId}::uuid
           FOR UPDATE`;
  if (rows.length === 0) throw refusal('EVIDENCE_HOLD_TARGET_UNKNOWN');
}

/** GR-13: after an indeterminate attempt the bytes may already be gone. */
async function lastCleanupIndeterminate(
  db: GovernedDb,
  file: { id: string; tenant_id: string; organization_id: string },
): Promise<boolean> {
  const latest = await db.file_cleanup_attempts.findFirst({
    where: {
      object_id: file.id,
      tenant_id: file.tenant_id,
      organization_id: file.organization_id,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { outcome: true },
  });
  return latest?.outcome === 'INDETERMINATE';
}

/**
 * GR-13 for a publication already recorded (a replayed key): true when the
 * hold's file cannot be shown to still have its bytes.
 */
export async function holdBytesUnverified(
  db: GovernedDb,
  scope: SchoolScope,
  stored: Prisma.JsonValue,
  probe: StoredBytesProbe,
): Promise<boolean> {
  const content = storedContent(stored, isEvidenceHoldContent);
  if (content.action !== 'PLACE' || content.targetType !== 'file_object')
    return false;
  const file = {
    id: content.targetId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  if (!(await lastCleanupIndeterminate(db, file))) return false;
  const row = await db.file_objects.findFirst({
    where: file,
    select: { server_path: true },
  });
  return !row || (await probe(row.server_path)) !== true;
}

/**
 * A placement is checked again at publication, before the hold in force is
 * touched. A file is locked with cleanup's own row lock: cleanup inserts its
 * claim first and re-reads holds under that lock, so either this sees the claim
 * or cleanup waits and then sees the hold. Returns true when the hold is
 * accepted on bytes the provider did not confirm (GR-13).
 */
async function assertStillPlaceable(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  content: EvidenceHoldContent,
  probe: StoredBytesProbe,
): Promise<boolean> {
  let unverified = false;
  if (content.targetType === 'file_object') {
    const file = {
      id: content.targetId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    };
    const locked = await lockFileObjectState(tx, file);
    if (!locked) throw refusal('EVIDENCE_HOLD_TARGET_UNKNOWN');
    if (locked.state === FILE_STATE.PURGED)
      throw refusal('EVIDENCE_HOLD_TARGET_PURGED');
    const claim = await tx.file_cleanup_attempts.findFirst({
      where: {
        object_id: file.id,
        tenant_id: file.tenant_id,
        organization_id: file.organization_id,
        outcome: 'CLAIMED',
      },
      select: { id: true },
    });
    if (claim) throw refusal('EVIDENCE_HOLD_CLEANUP_RUNNING');
    if (await lastCleanupIndeterminate(tx, file)) {
      const listed = await probe(locked.server_path);
      if (listed === false) throw refusal('EVIDENCE_HOLD_TARGET_PURGED');
      unverified = listed === null;
    }
  } else {
    await lockNamedRow(tx, scope, content);
  }
  if (!content.expiresAt) return unverified;
  // The database clock, read after any wait for the lock.
  const [clock] = await tx.$queryRaw<{ at: Date }[]>`
    SELECT clock_timestamp() AS at`;
  if (new Date(content.expiresAt) <= clock.at)
    throw refusal('EVIDENCE_HOLD_EXPIRY_PAST');
  return unverified;
}

/** Returns true when the hold stands on bytes nothing could confirm (GR-13). */
export async function applyEvidenceHold(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  draft: DraftRow,
  probe: StoredBytesProbe,
): Promise<boolean> {
  const content = storedContent(draft.content, isEvidenceHoldContent);
  const tenant_id = scope.tenantId;
  const organization_id = scope.organizationId;
  await assertHoldTarget(tx, scope, content);
  const unverified =
    content.action === 'PLACE' &&
    (await assertStillPlaceable(tx, scope, content, probe));
  const current = await holdInForce(tx, scope, draft.record_key);
  if (content.action === 'RELEASE') assertReleasable(current);
  if (current) {
    await tx.evidence_holds.updateMany({
      where: {
        id: current.id,
        tenant_id,
        organization_id,
        legal_hold: false,
      },
      data: { expires_at: new Date() },
    });
  }
  if (content.action === 'RELEASE') return false;
  // The row's id is the publishing draft's, so a later version can find it.
  await tx.evidence_holds.create({
    data: {
      id: draft.id,
      tenant_id,
      organization_id,
      target_type: content.targetType,
      target_id: content.targetId,
      purpose: content.purpose,
      legal_hold: content.legalHold,
      expires_at: content.expiresAt ? new Date(content.expiresAt) : null,
    },
  });
  return unverified;
}
