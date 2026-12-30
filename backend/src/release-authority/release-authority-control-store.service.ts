import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AdmissionContext } from './manifest-admission.helper';
import {
  commitCohortChange,
  type CohortChangeOutcome,
} from './release-authority-cohort-change.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { ControlWriteRace } from './release-authority-control-document.helper';
import {
  commitRevocation,
  type RevocationOutcome,
} from './release-authority-revocation.helper';

type StepUpConsume = (tx: Prisma.TransactionClient) => Promise<boolean>;
type Uncertain =
  | { outcome: 'UNAVAILABLE' }
  | { outcome: 'INDETERMINATE'; evidence_digest: string };

/**
 * ADR-007 D-CP-7 / D-CP-8 durable effects. Each runs in ONE serializable
 * transaction. A refusal or a pre-commit database failure writes nothing; a
 * failure that may have committed is reconciled by re-reading the same
 * document's receipt (a pure replay), and otherwise reported INDETERMINATE.
 */
@Injectable()
export class ReleaseAuthorityControlStore {
  constructor(private readonly prisma: PrismaService) {}

  revokeKey(
    bytes: string,
    ctx: AdmissionContext,
    principal: string,
    consume?: StepUpConsume,
  ): Promise<RevocationOutcome | Uncertain> {
    return this.run(bytes, consume, (tx) =>
      commitRevocation(tx, bytes, ctx, principal),
    );
  }

  changeCohort(
    bytes: string,
    membership: string,
    ctx: AdmissionContext,
    principal: string,
    consume?: StepUpConsume,
  ): Promise<CohortChangeOutcome | Uncertain> {
    return this.run(bytes, consume, (tx) =>
      commitCohortChange(tx, bytes, membership, ctx, principal),
    );
  }

  /**
   * ADR-007 Amendment 4 ruling R1: `consume` spends the operator's step-up
   * bound to exactly this document as the first statement of the effect's
   * transaction; an unspendable step-up refuses with nothing written.
   */
  private async run<T extends { outcome: string }>(
    bytes: string,
    consume: StepUpConsume | undefined,
    effect: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T | Uncertain | { outcome: 'REFUSED'; code: string }> {
    const body = async (
      tx: Prisma.TransactionClient,
    ): Promise<T | { outcome: 'REFUSED'; code: string }> =>
      consume && !(await consume(tx))
        ? { outcome: 'REFUSED', code: 'OPERATOR_SESSION_REQUIRED' }
        : effect(tx);
    try {
      return await this.prisma.$transaction(body, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof ControlWriteRace)
        return { outcome: 'REFUSED', code: 'CAS_CONFLICT' };
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        // P2034 serialization failure and P2002 uniqueness both rolled back:
        // a concurrent writer won. Re-read the receipt: the same document is
        // a replay, any other is a refusal. Nothing was written here.
        if (error.code === 'P2034' || error.code === 'P2002') {
          return (
            (await this.reconcile(body)) ?? {
              outcome: 'REFUSED',
              code: 'CAS_CONFLICT',
            }
          );
        }
        return { outcome: 'UNAVAILABLE' };
      }
      const replay = await this.reconcile(body);
      return replay?.outcome === 'REPLAYED'
        ? replay
        : { outcome: 'INDETERMINATE', evidence_digest: sha256Digest(bytes) };
    }
  }

  /**
   * Re-runs the body and keeps only a decision reached before any write (a
   * replay or a refusal); a run that would commit is rolled back unanswered.
   */
  private async reconcile<T extends { outcome: string }>(
    body: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T | null> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const result = await body(tx);
          if (result.outcome !== 'REPLAYED' && result.outcome !== 'REFUSED')
            throw new ControlWriteRace();
          return result;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch {
      return null;
    }
  }
}
