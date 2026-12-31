import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * features/feature-85, "Assigned-lecturer binding" (PROVISIONAL). One refusal
 * for every caller who is not the lecturer, so a missing record and another
 * lecturer's record read alike.
 */
export function notAssignedLecturer(): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
    'Only the assigned lecturer may do this',
  );
}

export async function assertSessionLecturer(
  store: Pick<TertiaryAttendanceStore, 'isAssignedLecturer'>,
  scope: TertiaryAttendanceScope,
  sessionId: string,
  actorId: string,
): Promise<void> {
  if (!(await store.isAssignedLecturer(scope, sessionId, actorId)))
    throw notAssignedLecturer();
}

export async function assertAssignmentsHeld(
  store: Pick<TertiaryAttendanceStore, 'holdsStaffAssignments'>,
  scope: TertiaryAttendanceScope,
  offeringId: string,
  staffAssignmentIds: readonly string[],
  actorId: string,
): Promise<void> {
  const held = await store.holdsStaffAssignments(
    scope,
    offeringId,
    staffAssignmentIds,
    actorId,
  );
  if (!held) throw notAssignedLecturer();
}
