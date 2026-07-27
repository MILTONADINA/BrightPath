export interface RegistrationChallenge {
  user_id: string;
  challenge: string;
  type: "registration";
  expires_at: string;
}

export interface RegistrationChallengeClient {
  from(table: string): {
    upsert(
      row: RegistrationChallenge,
    ): PromiseLike<{ error?: { message?: string } | null }>;
  };
}

/**
 * Persist the challenge before issuing credential-creation options.
 *
 * supabase-js resolves database failures as `{ error }`. If that result is
 * ignored, the browser receives a challenge that webauthn-verify cannot find,
 * so the user completes the authenticator ceremony only to hit a dead end.
 */
export async function persistRegistrationChallenge(
  client: RegistrationChallengeClient,
  challenge: RegistrationChallenge,
): Promise<void> {
  const { error } = await client
    .from("webauthn_challenges")
    .upsert(challenge);

  if (error) {
    throw new Error(
      `webauthn registration challenge upsert failed: ${
        error.message ?? "unknown database error"
      }`,
    );
  }
}
