/**
 * Feature 55 GR-07: writes the `evidence_holds` rows the purge and retraction
 * paths read. A hold row is never deleted and only its expiry may change, so a
 * later version or a release ends the earlier non-legal row by expiring it.
 */
import { Prisma } from '@prisma/client';
import { refusal } from '../../release-control/governed/governed.errors';
import type { SchoolScope } from '../../release-control/governed/governed.ports';
import {
  type DraftRow,
  type GovernedDb,
  governedStore,
} from '../../release-control/governed/governed.stores';

export const EVIDENCE_HOLD_FAMILY = 'evidence_hold';

export interface EvidenceHoldContent {
  action: 'PLACE' | 'RELEASE';
  targetType: 'file_object' | 'conversation_message';
  targetId: string;
  holdRef: string;
  purpose: string;
  legalHold: boolean;
  expiresAt: string | null;
}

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
  const content = row?.content as unknown as EvidenceHoldContent | undefined;
  return row && content?.action === 'PLACE' ? { id: row.id, content } : null;
}

export function assertReleasable(
  current: { content: EvidenceHoldContent } | null,
): void {
  if (!current) throw refusal('EVIDENCE_HOLD_NOTHING_TO_RELEASE');
  if (current.content.legalHold)
    throw refusal('EVIDENCE_HOLD_LEGAL_NOT_RELEASABLE');
}

export async function applyEvidenceHold(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  draft: DraftRow,
): Promise<void> {
  const content = draft.content as unknown as EvidenceHoldContent;
  const tenant_id = scope.tenantId;
  const organization_id = scope.organizationId;
  await assertHoldTarget(tx, scope, content);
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
  if (content.action === 'RELEASE') return;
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
}
