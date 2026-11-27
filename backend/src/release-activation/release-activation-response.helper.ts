import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allowedNextReleaseActivationStates,
  isReleaseActivationState,
} from './release-activation-states';
import type { ReleaseReceiptRow } from './release-activation-commit.helper';
import type {
  DurableProcessActivationReceiptDto,
  DurableProcessActivationSummaryDto,
  DurableProcessActivationTransitionDto,
  DurableProcessActivationTransitionResponseDto,
} from './dto/release-activation.dto';

export function toReceiptDto(
  row: ReleaseReceiptRow,
): DurableProcessActivationReceiptDto {
  return {
    receipt_id: row.receipt_id,
    from_state: row.from_state,
    to_state: row.to_state,
    outcome: row.outcome,
    failure_code: row.failure_code ?? null,
    signers: row.signers ?? [],
    receipt_ref: row.receipt_ref,
    committed_at: row.committed_at.toISOString(),
  };
}

export function toActivationSummary(row: {
  manifest_digest: string;
  state: string;
  manifest_sequence: bigint;
  receipt_id: string;
  updated_at: Date;
}): DurableProcessActivationSummaryDto {
  return {
    manifest_digest: row.manifest_digest,
    state: row.state,
    manifest_sequence: row.manifest_sequence.toString(),
    receipt_id: row.receipt_id,
    allowed_next_states: isReleaseActivationState(row.state)
      ? [...allowedNextReleaseActivationStates(row.state)]
      : [],
    updated_at: row.updated_at.toISOString(),
  };
}

/**
 * A lost response reconciles to exactly the committed result without
 * reapplying the transition. The same intent with a different transition is a
 * conflict, never a second effect.
 */
export async function replayCommittedReleaseIntent(
  prisma: PrismaService,
  profileId: string,
  dto: DurableProcessActivationTransitionDto,
): Promise<DurableProcessActivationTransitionResponseDto | null> {
  const prior = await prisma.release_receipts.findFirst({
    where: {
      profile_id: profileId,
      intent_id: dto.intent_id,
      outcome: 'COMMITTED',
    },
  });
  if (!prior) return null;
  if (
    prior.manifest_digest !== dto.manifest_digest ||
    prior.to_state !== dto.to_state
  ) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_INTENT_CONFLICT,
      'This intent was already committed with a different transition.',
    );
  }
  const row = await prisma.release_activations.findUnique({
    where: {
      profile_id_manifest_digest: {
        profile_id: profileId,
        manifest_digest: dto.manifest_digest,
      },
    },
    select: { state: true },
  });
  return {
    profile_id: profileId,
    manifest_digest: dto.manifest_digest,
    state: row?.state ?? prior.to_state,
    receipt: toReceiptDto(prior),
    replayed: true,
  };
}
