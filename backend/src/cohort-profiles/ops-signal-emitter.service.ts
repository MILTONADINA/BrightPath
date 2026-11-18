import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  admitSignal,
  runtimeArtifactSha,
  type ApprovedSignalInventory,
  type SignalEmission,
} from './ops-signal-redaction.helper';
import { signalExpiresAt } from './ops-signal-retention.helper';

export type SignalEmitResult =
  { accepted: true } | { accepted: false; reason: string };

/**
 * Server-side operational signal emitter (feature 08 FR-004, FR-008). Only the
 * OPERATIONS inventory is emitted here: analytics, crash and replay are separate
 * inventories that stay disabled and cannot borrow this approval. A dropped
 * event increments a redacted drop counter (reason only), never the payload.
 */
@Injectable()
export class OpsSignalEmitterService {
  private readonly logger = new Logger(OpsSignalEmitterService.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(
    journey: string,
    signalName: string,
    emission: SignalEmission,
  ): Promise<SignalEmitResult> {
    try {
      const inventory = await this.prisma.signal_inventories.findFirst({
        where: {
          inventory_type: 'OPERATIONS',
          journey,
          signal_name: signalName,
          status: 'APPROVED',
        },
        select: {
          id: true,
          outcome_values: true,
          fields: true,
          labels: true,
          retention_days: true,
        },
      });
      if (!inventory)
        return this.drop(journey, signalName, 'INVENTORY_UNAPPROVED');
      const admitted = admitSignal(
        inventory as unknown as ApprovedSignalInventory,
        emission,
        runtimeArtifactSha(),
      );
      if (!admitted.accepted)
        return this.drop(journey, signalName, admitted.reason);
      const observedAt = new Date();
      const expiresAt = signalExpiresAt(observedAt, inventory.retention_days);
      if (!expiresAt)
        return this.drop(journey, signalName, 'RETENTION_INVALID');
      await this.prisma.operational_signal_events.create({
        data: {
          inventory_id: inventory.id,
          journey,
          signal_name: signalName,
          outcome: admitted.outcome,
          value:
            admitted.value === null ? null : new Prisma.Decimal(admitted.value),
          labels: admitted.labels as Prisma.InputJsonObject,
          fields: admitted.fields as Prisma.InputJsonObject,
          artifact_sha: emission.artifact_sha,
          observed_at: observedAt,
          expires_at: expiresAt,
        },
        select: { id: true },
      });
      return { accepted: true };
    } catch (error) {
      // The missing-signal alert, not this caller, reports a broken pipeline.
      this.logger.warn(
        `signal store unavailable (${error instanceof Error ? error.name : 'unknown'})`,
      );
      return { accepted: false, reason: 'STORE_UNAVAILABLE' };
    }
  }

  private async drop(
    journey: string,
    signalName: string,
    reason: string,
  ): Promise<SignalEmitResult> {
    await this.prisma.operational_signal_drops.create({
      data: { journey, signal_name: signalName, reason },
      select: { id: true },
    });
    return { accepted: false, reason };
  }
}
