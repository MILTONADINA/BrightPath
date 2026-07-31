export interface SupabaseErrorLike {
  message?: string;
}

export type ChallengeConsumptionCode =
  | "challenge_consume_failed"
  | "challenge_already_consumed";

export class ChallengeConsumptionError extends Error {
  constructor(
    readonly code: ChallengeConsumptionCode,
    message: string,
  ) {
    super(message);
    this.name = "ChallengeConsumptionError";
  }
}

/**
 * Consume the verified ceremony challenge before committing its credential
 * effect. That ordering is deliberately fail-closed: a storage failure or a
 * concurrent winner prevents the credential/counter mutation, while a later
 * commit failure merely requires the user to start a fresh ceremony.
 */
export async function consumeChallengeBeforeCommit<T>(
  consume: () => Promise<{
    data: Array<{ user_id?: string }> | null;
    error: SupabaseErrorLike | null;
  }>,
  commit: () => Promise<T>,
): Promise<T> {
  const result = await consume();
  if (result.error) {
    throw new ChallengeConsumptionError(
      "challenge_consume_failed",
      result.error.message ?? "WebAuthn challenge consumption failed",
    );
  }
  if (result.data?.length !== 1) {
    throw new ChallengeConsumptionError(
      "challenge_already_consumed",
      "WebAuthn challenge was already consumed",
    );
  }
  return await commit();
}
