// Keep edge roster reads aligned with the backend's canonical
// backend/src/students/enrollment-status.ts contract. `active` is a legacy
// production value that remains readable until its data migration is applied.
export const CURRENT_ENROLLMENT_STATUSES = ["active", "enrolled"] as const;
