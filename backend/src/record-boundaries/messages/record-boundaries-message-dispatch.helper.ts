import type { PrismaService } from '../../prisma/prisma.service';
import type { SnapshotRow } from './message-audience-snapshot.helper';

export type DispatchTarget = Pick<
  SnapshotRow,
  | 'id'
  | 'tenant_id'
  | 'organization_id'
  | 'kind'
  | 'sender_user_id'
  | 'target_class_id'
>;

/** The tenant, organization and snapshot predicate every dispatch query repeats. */
export function scope(snapshot: DispatchTarget) {
  return {
    tenant_id: snapshot.tenant_id,
    organization_id: snapshot.organization_id,
    snapshot_id: snapshot.id,
  };
}

/** Mark the snapshot complete once no pending or claimed operation remains. */
export async function closeIfDrained(
  prisma: PrismaService,
  snapshot: DispatchTarget,
): Promise<void> {
  const open = await prisma.message_recipient_operations.findFirst({
    where: {
      ...scope(snapshot),
      dispatch_state: { in: ['pending', 'claimed'] },
    },
    select: { id: true },
  });
  if (open) return;
  await prisma.message_audience_snapshots.updateMany({
    where: {
      id: snapshot.id,
      tenant_id: snapshot.tenant_id,
      organization_id: snapshot.organization_id,
      dispatch_state: { in: ['accepted', 'dispatching'] },
    },
    data: { dispatch_state: 'complete', completed_at: new Date() },
  });
}
