import { CeremonyFailureError } from './ceremony-copy';
import { getCeremonyService } from './ceremony-service';

/**
 * INV-SEC-030: change the signed-in account's password through the NestJS
 * transition. It proves the CURRENT password (a forced change proves the
 * temporary one), ends every other session and returns a replacement session
 * that the store adopts. `signedOut` is true only when the password changed
 * but no replacement could be minted, so the person must sign in again.
 * Failures throw a CeremonyFailureError whose message is fixed, user-safe copy.
 */
export async function changeWebSessionPassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ signedOut: boolean }> {
  const result = await getCeremonyService().changePassword(currentPassword, newPassword);
  if (!result.ok) throw new CeremonyFailureError(result.failure, 'change');
  return result.value;
}

/** Step-up re-authentication: the proof is recorded server-side on this session. */
export async function reauthenticateWebSession(password: string): Promise<void> {
  const result = await getCeremonyService().reauthenticate(password);
  if (!result.ok) throw new CeremonyFailureError(result.failure, 'reauth');
}
