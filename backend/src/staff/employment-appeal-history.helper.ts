import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export type AppealEventKind = 'received' | 'resolved' | 'restored';

/**
 * Appends the next version of one appeal's history (feature-16 FR-002). Versions are
 * allocated from the latest stored version, and the table's unique keys refuse a
 * duplicate version or intent. Only value-free snapshots are passed in.
 */
export async function appendAppealEvent(
  tx: Tx,
  args: {
    tenantId: string;
    appeal: { id: string; organization_id: string };
    kind: AppealEventKind;
    intentId: string;
    actorUserId: string;
    snapshot: Prisma.InputJsonObject;
  },
) {
  const latest = await tx.employment_appeal_events.findFirst({
    where: { tenant_id: args.tenantId, appeal_id: args.appeal.id },
    orderBy: [{ version_no: 'desc' }],
    select: { version_no: true },
  });
  return tx.employment_appeal_events.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: args.appeal.organization_id,
      appeal_id: args.appeal.id,
      version_no: (latest?.version_no ?? 0) + 1,
      event_kind: args.kind,
      intent_id: args.intentId,
      actor_user_id: args.actorUserId,
      snapshot: args.snapshot,
    },
  });
}

/** The stored event for a client intent, if one was already recorded. */
export function findAppealEventByIntent(
  tx: Tx,
  tenantId: string,
  intentId: string,
) {
  return tx.employment_appeal_events.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
}
