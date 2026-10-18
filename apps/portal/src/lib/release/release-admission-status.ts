/**
 * INV-AUTHZ-034 — the states the portal's view of the release can be in.
 *
 * - `inactive`  profile-driven navigation is off for this build
 * - `idle`      no signed-in user, so there is no principal to project for
 * - `loading`   discovery has not answered yet
 * - `ready`     discovery returned a selected profile's operation list
 * - `nothing`   the release refused, or no profile is selected
 * - `error`     we could not find out (retryable; never "nothing available")
 */
export type ReleaseAdmissionStatus =
  | 'inactive'
  | 'idle'
  | 'loading'
  | 'ready'
  | 'nothing'
  | 'error';
