import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthCeremonyStore, CeremonyRow } from './auth-ceremony.store';

export interface LinkCompletion {
  token: string;
  new_password: string;
  intent_id: string;
}

export const LINK_COMPLETED = Object.freeze({
  status: 'completed' as const,
  reauthentication_required: true,
});

/** Same intent replays the exact operation; pending provider work conflicts. */
export async function replayRecoveryClaim(
  store: AuthCeremonyStore,
  row: CeremonyRow,
  input: LinkCompletion,
  apply: (
    row: CeremonyRow,
    startedAt: number,
  ) => Promise<typeof LINK_COMPLETED>,
): Promise<typeof LINK_COMPLETED> {
  if (row.claim_intent_id !== input.intent_id) throw ceremonyRefused();
  if (row.outcome === 'completed') return LINK_COMPLETED;
  if (row.outcome === 'pending') {
    throw new DomainException(
      ErrorCode.AUTH_CEREMONY_CONFLICT,
      'Another completion of this link is in progress.',
    );
  }
  if (row.outcome === 'indeterminate') {
    const startedAt = performance.now();
    const resumed = await store.resume(
      row.id,
      input.intent_id,
      row.attempt_count,
    );
    if (resumed) return apply(resumed, startedAt);
  }
  throw ceremonyRefused();
}

/** One generic refusal for unknown, expired, used, swapped or exhausted links. */
export function ceremonyRefused(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_CEREMONY_REFUSED,
    'This link cannot be used. Request a new one.',
  );
}
