import type { SignupDependencies, SignupRegistration } from './signup.contract';
import { assertSignupPractice } from './signup-practice.helper';

/** Recover a reserved creation only with the same keyed input and exact UUID. */
export async function createSignupRegistration(
  deps: SignupDependencies,
  email: string,
  password: string,
): Promise<SignupRegistration | null> {
  const subjectId = deps.crypto.id();
  let row = await deps.store.reserve(
    deps.crypto.id(),
    subjectId,
    email,
    deps.crypto.creation(subjectId, email, password),
  );
  if (!row) {
    row = await deps.store.readEmail(email);
    if (
      !row ||
      row.state !== 'creating' ||
      !deps.crypto.matchesCreation(
        row.creation_digest,
        row.subject_id,
        email,
        password,
      )
    )
      return null;
    assertSignupPractice(deps.environment());
    // A successful create followed by a process crash is read back, not retried.
    if (await deps.provider.read(row.subject_id)) return row;
  }
  assertSignupPractice(deps.environment());
  try {
    await deps.provider.create({ id: row.subject_id, email, password });
  } catch {
    // Unknown result is not permission to adopt an email match, set a password
    // or delete anything. The caller re-reads only this recorded subject UUID.
  }
  return row;
}
