/**
 * Feature 15 (durable process), group files-intake: operation vocabulary and
 * grants for BP-FILE-RESERVE-001, BP-FILE-CONFIRM-001 and
 * BP-FILE-CAPABILITY-CUSTODY-001 (reacquisition revalidates `file.reserve`).
 *
 * Ids are working ids; LB-09 assigns the final `catalogue_operation_id`.
 *
 * Grants are DENY-BY-DEFAULT. OWNER-GRANT-001 (which role holds which
 * capability at the first school) is undecided, so no role is granted any
 * operation. A role label never creates authority (CLAUDE.md rule 10).
 * Independently of grants, OWNER-FILE-001 / FR-018 keep every file operation
 * absent from FIRST_SCHOOL_PORTAL_V1; see `file-lifecycle-admission.ts`.
 */
export const DURABLE_PROCESS_FILES_INTAKE_OPERATIONS = {
  FILE_RESERVE: 'file.reserve',
  FILE_CONFIRM: 'file.confirm',
} as const;

export type DurableProcessFilesIntakeOperation =
  (typeof DURABLE_PROCESS_FILES_INTAKE_OPERATIONS)[keyof typeof DURABLE_PROCESS_FILES_INTAKE_OPERATIONS];

const OPS = DURABLE_PROCESS_FILES_INTAKE_OPERATIONS;

/**
 * Role grants per operation, evaluated against the caller's role rows for
 * the exact school (`organization_id`) of the reservation, or a tenant-wide
 * row. Every list stays empty until OWNER-GRANT-001 is decided.
 */
export const DURABLE_PROCESS_FILES_INTAKE_GRANTS: Readonly<
  Record<DurableProcessFilesIntakeOperation, readonly string[]>
> = Object.freeze({
  [OPS.FILE_RESERVE]: Object.freeze([] as string[]),
  [OPS.FILE_CONFIRM]: Object.freeze([] as string[]),
});

/** True when one of the caller's school-scoped roles is granted the operation. */
export function isDurableProcessFilesIntakeGranted(
  operation: DurableProcessFilesIntakeOperation,
  roles: readonly string[],
): boolean {
  const granted = DURABLE_PROCESS_FILES_INTAKE_GRANTS[operation];
  return roles.some((role) => granted.includes(role));
}
