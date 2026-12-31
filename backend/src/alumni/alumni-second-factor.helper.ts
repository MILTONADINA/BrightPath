/**
 * Feature 48 AO-4 and AO-6: the two school-grant doors whose capability takes a
 * second factor. Their service sources are handed this request's proof, read
 * from its one authorization snapshot; no proof, or no snapshot, is "no".
 */
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';

export const ALUMNI_SECOND_FACTOR_DOOR_IDS: ReadonlySet<string> = new Set([
  'alumni.invite',
  'alumni.event.publish',
]);

export function alumniSecondFactorProven(
  request: object,
  userId: string,
): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return snapshot.subjectId === userId && snapshot.mfa.sessionProven === true;
  } catch {
    return false;
  }
}
