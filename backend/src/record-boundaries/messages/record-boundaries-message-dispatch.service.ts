import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { writeRecordAudit } from '../record-boundary-common.helper';
import {
  currentRecipients,
  senderStillAuthorized,
} from './message-audience-revalidate.helper';
import type { SnapshotRow } from './message-audience-snapshot.helper';
import {
  MESSAGE_AUDIT,
  MESSAGE_DISPATCH_BATCH,
  MESSAGE_DISPATCH_LEASE_MS,
  MESSAGE_DISPATCH_MAX_ROUNDS,
} from './record-boundaries-messages.constants';

type DispatchTarget = Pick<
  SnapshotRow,
  'id' | 'tenant_id' | 'organization_id' | 'kind' | 'sender_user_id' | 'target_class_id'
>;

/**
 * Per-recipient dispatch of an accepted audience (FR-026; BLUEPRINT 10.7/17.7).
 * Operations are claimed with a lease (CAS on state), each recipient and the
 * sender are revalidated at effect time, and the outcome plus its audit row
 * commit together. A former recipient is withheld and receives nothing. A crash
 * mid-dispatch leaves pending or lease-expired claims that the next call resumes
 * (duplicate send with the same intent, or a bounded worker). Only the in-app
 * channel exists: dispatch makes the message visible in the recipient's inbox;
 * provider_state stays not_requested because no provider effect is attempted.
 */
@Injectable()
export class RecordBoundariesMessageDispatchService {
  private readonly logger = new Logger(RecordBoundariesMessageDispatchService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Dispatch what is pending; never throws (the durable rows are the truth). */
  async resume(snapshot: DispatchTarget): Promise<void> {
    try {
      await this.dispatch(snapshot);
    } catch (error) {
      this.logger.warn(
        `Message dispatch paused for snapshot ${snapshot.id}: ${String(error)}`,
      );
    }
  }

  private scope(snapshot: DispatchTarget) {
    return {
      tenant_id: snapshot.tenant_id,
      organization_id: snapshot.organization_id,
      snapshot_id: snapshot.id,
    };
  }

  private async dispatch(snapshot: DispatchTarget): Promise<void> {
    for (let round = 0; round < MESSAGE_DISPATCH_MAX_ROUNDS; round += 1) {
      const claimed = await this.claimBatch(snapshot);
      if (claimed.length === 0) break;
      await this.settleBatch(snapshot, claimed);
    }
    await this.closeIfDrained(snapshot);
  }

  private async claimBatch(
    snapshot: DispatchTarget,
  ): Promise<Array<{ id: string; recipient_user_id: string; claim: string }>> {
    const now = new Date();
    const claimable = {
      ...this.scope(snapshot),
      OR: [
        { dispatch_state: 'pending' },
        { dispatch_state: 'claimed', lease_until: { lt: now } },
      ],
    };
    const batch = await this.prisma.message_recipient_operations.findMany({
      where: claimable,
      select: { id: true },
      orderBy: { id: 'asc' },
      take: MESSAGE_DISPATCH_BATCH,
    });
    if (batch.length === 0) return [];
    const claim = randomUUID();
    await this.prisma.message_recipient_operations.updateMany({
      where: { ...claimable, id: { in: batch.map((row) => row.id) } },
      data: {
        dispatch_state: 'claimed',
        claim_token: claim,
        lease_until: new Date(now.getTime() + MESSAGE_DISPATCH_LEASE_MS),
        dispatch_attempts: { increment: 1 },
      },
    });
    await this.prisma.message_audience_snapshots.updateMany({
      where: {
        id: snapshot.id,
        tenant_id: snapshot.tenant_id,
        organization_id: snapshot.organization_id,
        dispatch_state: 'accepted',
      },
      data: { dispatch_state: 'dispatching' },
    });
    const won = await this.prisma.message_recipient_operations.findMany({
      where: { ...this.scope(snapshot), claim_token: claim, dispatch_state: 'claimed' },
      select: { id: true, recipient_user_id: true },
      take: MESSAGE_DISPATCH_BATCH,
    });
    return won.map((row) => ({ ...row, claim }));
  }

  private async settleBatch(
    snapshot: DispatchTarget,
    claimed: Array<{ id: string; recipient_user_id: string; claim: string }>,
  ): Promise<void> {
    const claim = claimed[0].claim;
    const senderOk = await senderStillAuthorized(this.prisma, snapshot);
    const current = senderOk
      ? await currentRecipients(
          this.prisma,
          snapshot,
          claimed.map((row) => row.recipient_user_id),
        )
      : new Set<string>();
    const allowed = claimed.filter((row) => current.has(row.recipient_user_id));
    const withheld = claimed.filter((row) => !current.has(row.recipient_user_id));
    const now = new Date();
    const owned = { ...this.scope(snapshot), claim_token: claim, dispatch_state: 'claimed' };
    const release = { claim_token: null, lease_until: null, revalidated_at: now };
    await this.prisma.$transaction(async (tx) => {
      if (allowed.length) {
        await tx.message_recipient_operations.updateMany({
          where: { ...owned, id: { in: allowed.map((row) => row.id) } },
          data: { ...release, dispatch_state: 'dispatched', dispatched_at: now },
        });
      }
      if (withheld.length) {
        await tx.message_recipient_operations.updateMany({
          where: { ...owned, id: { in: withheld.map((row) => row.id) } },
          data: {
            ...release,
            dispatch_state: 'withheld',
            withheld_reason: senderOk ? 'relationship_revoked' : 'sender_authority_revoked',
          },
        });
      }
      await writeRecordAudit(tx, {
        tenantId: snapshot.tenant_id,
        organizationId: snapshot.organization_id,
        actorId: snapshot.sender_user_id,
        action: MESSAGE_AUDIT.DISPATCH,
        resourceType: MESSAGE_AUDIT.RESOURCE,
        resourceId: snapshot.id,
        changes: { dispatched: allowed.length, withheld: withheld.length },
      });
    });
  }

  private async closeIfDrained(snapshot: DispatchTarget): Promise<void> {
    const open = await this.prisma.message_recipient_operations.findFirst({
      where: {
        ...this.scope(snapshot),
        dispatch_state: { in: ['pending', 'claimed'] },
      },
      select: { id: true },
    });
    if (open) return;
    await this.prisma.message_audience_snapshots.updateMany({
      where: {
        id: snapshot.id,
        tenant_id: snapshot.tenant_id,
        organization_id: snapshot.organization_id,
        dispatch_state: { in: ['accepted', 'dispatching'] },
      },
      data: { dispatch_state: 'complete', completed_at: new Date() },
    });
  }
}
