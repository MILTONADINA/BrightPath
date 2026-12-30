/**
 * Feature 54 (BPB-API-FILE-ISSUANCE) capability vocabulary.
 *
 * Reserve, confirm, promote, scan, attach, read and issue are SEPARATE
 * authorities: holding one never implies another (spec "Separate
 * authorities"). Grants are deny-by-default: OWNER-GRANT-001 is undecided and
 * OWNER-FILE-001 / OWNER-EXPORT-001 enable no file or issuance operation in
 * release 1, so no role holds any capability and no operation is admitted.
 */
export const FILE_ISSUANCE_CAPABILITIES = [
  'file.reserve',
  'file.confirm',
  'file.promote',
  'file.scan',
  'file.attach',
  'file.read',
  'document.request',
  'document.generate',
  'document.issue',
  'document.read',
] as const;

export type FileIssuanceCapability =
  (typeof FILE_ISSUANCE_CAPABILITIES)[number];

/** Role -> capabilities. Empty until OWNER-GRANT-001 is decided. */
export const FILE_ISSUANCE_GRANTS: Readonly<
  Record<string, readonly FileIssuanceCapability[]>
> = Object.freeze({});

/**
 * Operations a release profile admits. Empty: OWNER-FILE-001 and
 * OWNER-EXPORT-001 keep every file and issuance operation out of release 1.
 */
export const FILE_ISSUANCE_ADMITTED_OPERATIONS: ReadonlySet<FileIssuanceCapability> =
  new Set<FileIssuanceCapability>();

export function rolesHoldFileIssuanceCapability(
  roles: readonly string[],
  capability: FileIssuanceCapability,
  grants: Readonly<
    Record<string, readonly FileIssuanceCapability[]>
  > = FILE_ISSUANCE_GRANTS,
): boolean {
  return roles.some(
    (role) =>
      Object.prototype.hasOwnProperty.call(grants, role) &&
      grants[role].includes(capability),
  );
}
