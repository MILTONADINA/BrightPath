/**
 * ADR-007 D-AC12-3, D-AC12-5, D-AC12-8 / BR-15, BR-18, BR-21: the durable
 * highest-installed-version record per deployment target. A verified boot
 * receipt is recorded in ONE serializable transaction; genesis is 0 (no row),
 * and a new installation must carry a strictly higher anti_rollback_version.
 * Replaying the exact current receipt (same idempotency key, same digest) is a
 * no-op; the same key on a different document is a conflict; a superseded
 * receipt is never resurrected. The table is append-only
 * (migration *_release_authority_boot_installations.sql), so runtime can never
 * rewrite or extend an installation (BR-21).
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { BootInstallationCandidate } from './boot-installation-receipt.helper';
import type { BootBootstrapInput } from './boot-runtime-inputs.helper';
import {
  BootBaselineRefused,
  installBootBaseline,
} from './boot-baseline-install.helper';

export interface BootInstallationRow {
  target_key: string;
  anti_rollback_version: bigint;
  idempotency_key: string;
  receipt_digest: string;
}

export type BootInstallationDecision =
  { ok: true; action: 'INSERT' | 'REPLAY' } | { ok: false; findings: string[] };

export type BootInstallationRecord =
  { ok: true; replay: boolean } | { ok: false; findings: string[] };

/** Records a verified candidate; the loader installs only after `ok`. */
export interface BootInstallationRecorder {
  record(
    candidate: BootInstallationCandidate,
    bootstrap?: BootBootstrapInput,
  ): Promise<BootInstallationRecord>;
}

export function decideBootInstallation(
  c: BootInstallationCandidate,
  sameKey: BootInstallationRow | null,
  highest: BootInstallationRow | null,
): BootInstallationDecision {
  if (sameKey) {
    if (
      sameKey.receipt_digest !== c.receipt_digest ||
      sameKey.target_key !== c.target_key
    )
      return { ok: false, findings: ['BOOT_RECEIPT_IDEMPOTENCY_CONFLICT'] };
    // Only the current installation replays; a superseded receipt stays dead.
    return highest?.idempotency_key === c.idempotency_key
      ? { ok: true, action: 'REPLAY' }
      : { ok: false, findings: ['BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC'] };
  }
  const floor = highest?.anti_rollback_version ?? 0n;
  return BigInt(c.anti_rollback_version) > floor
    ? { ok: true, action: 'INSERT' }
    : { ok: false, findings: ['BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC'] };
}

@Injectable()
export class ReleaseAuthorityBootInstallationStore implements BootInstallationRecorder {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    c: BootInstallationCandidate,
    bootstrap?: BootBootstrapInput,
  ): Promise<BootInstallationRecord> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          if (bootstrap)
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'release_authority_boot:' + c.target_key}))`;
          const rows = tx.release_authority_boot_installations;
          const sameKey = await rows.findUnique({
            where: { idempotency_key: c.idempotency_key },
          });
          const highest = await rows.findFirst({
            where: { target_key: c.target_key },
            orderBy: { anti_rollback_version: 'desc' },
          });
          const decision = decideBootInstallation(c, sameKey, highest);
          if (!decision.ok) return decision;
          if (decision.action === 'INSERT') {
            await rows.create({
              data: {
                target_key: c.target_key,
                anti_rollback_version: BigInt(c.anti_rollback_version),
                idempotency_key: c.idempotency_key,
                receipt_digest: c.receipt_digest,
                boot_policy_digest: c.boot_policy_digest,
                root_key_id: c.root_key_id,
              },
            });
          }
          if (bootstrap)
            await installBootBaseline(
              tx,
              c,
              bootstrap,
              decision.action === 'REPLAY',
            );
          return { ok: true, replay: decision.action === 'REPLAY' };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof BootBaselineRefused)
        return { ok: false, findings: [error.message] };
      // Unreadable or contended durable state never installs (fail closed).
      return { ok: false, findings: ['BOOT_RECEIPT_RECORD_UNAVAILABLE'] };
    }
  }
}
