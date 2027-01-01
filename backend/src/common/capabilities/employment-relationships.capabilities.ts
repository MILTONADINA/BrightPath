/**
 * feature-17 (BPA-EMPLOYMENT-RELATIONSHIPS) capability vocabulary.
 *
 * Capabilities are the only authority for these operations (RBAC.md): a role
 * label, rank or wildcard never grants one. Each route is admitted by a live
 * stored school grant of the id here (school-capability.catalogue.ts; CTO
 * defaults 20 and 21, PROVISIONAL).
 */

export const EMPLOYMENT_CAPABILITIES = {
  EMPLOYMENT_CREATE: 'hr.employment.create',
  EMPLOYMENT_VERSION: 'hr.employment.version',
  EMPLOYMENT_READ: 'hr.employment.read',
  EXIT_SCHEDULE: 'hr.exit.schedule',
  LINKAGE_VERIFY: 'hr.linkage.verify',
  /**
   * Reviewer read of recorded linkages and possible-duplicate signals
   * (US-17.4, FR-015). A read only: it can never create a link or merge.
   */
  LINKAGE_READ: 'hr.linkage.read',
} as const;

/**
 * One purpose partition per sensitive class (FR-009, Data Model Requirements
 * `hr_partition_*`). Leave, time and payroll are named by FR-009 but have no
 * partition table in this feature: leave lives in the existing leave module,
 * time and payroll are out of scope (no payroll route exists here).
 */
export const STAFF_DATA_PARTITIONS = [
  'contact',
  'identity',
  'safeguarding',
  'qualifications',
  'health',
  'conduct',
  'performance',
  'compensation',
  'bank_tax',
] as const;

export type StaffDataPartition = (typeof STAFF_DATA_PARTITIONS)[number];

/** Classes a manager-facing projection may never carry (FR-014, SC-003). */
export const MANAGER_FORBIDDEN_PARTITIONS: ReadonlySet<StaffDataPartition> =
  new Set<StaffDataPartition>([
    'identity',
    'safeguarding',
    'health',
    'conduct',
    'performance',
    'compensation',
    'bank_tax',
  ]);

export function partitionReadCapability(
  partition: StaffDataPartition,
): `hr.partition.${StaffDataPartition}.read` {
  return `hr.partition.${partition}.read`;
}

export function partitionWriteCapability(
  partition: StaffDataPartition,
): `hr.partition.${StaffDataPartition}.write` {
  return `hr.partition.${partition}.write`;
}

export type EmploymentCapability =
  | (typeof EMPLOYMENT_CAPABILITIES)[keyof typeof EMPLOYMENT_CAPABILITIES]
  | ReturnType<typeof partitionReadCapability>
  | ReturnType<typeof partitionWriteCapability>;

/**
 * Role -> capability grants. EMPTY for ever: the role map is retired and admits
 * nobody to any route. It only answers the field-level projection, which keeps
 * no partition field for anyone.
 */
export const EMPLOYMENT_CAPABILITY_GRANTS: ReadonlyMap<
  string,
  ReadonlySet<EmploymentCapability>
> = new Map();

export const EMPLOYMENT_OPERATIONS = {
  CREATE: 'employment.create',
  VERSION: 'employment.version',
  READ: 'employment.read',
  LIST: 'employment.list',
  PARTITION_READ: 'employment.partition.read',
  EXIT_SCHEDULE: 'employment.exit.schedule',
  EXIT_CANCEL: 'employment.exit.cancel',
  LINKAGE_RECORD: 'employment.linkage.record',
  LINKAGE_LIST: 'employment.linkage.list',
  DUPLICATE_SIGNALS: 'employment.linkage.duplicate_signals',
  PARTITION_WRITE: 'employment.partition.write',
  LINKAGE_PROPOSALS: 'employment.linkage.proposals',
  LINKAGE_PROPOSE: 'employment.linkage.propose',
  LINKAGE_CONFIRM: 'employment.linkage.confirm',
} as const;

/**
 * Acts refused to everyone. A linkage record takes its verifier as a typed
 * field, so one person can assert a second person's check; it stays off until
 * the verifier approves in their own session (feature 17, "Linkage record
 * stays refused").
 */
export const EMPLOYMENT_WITHHELD_OPERATIONS: ReadonlySet<string> = new Set([
  EMPLOYMENT_OPERATIONS.LINKAGE_RECORD,
]);

/** True only when some held role carries an explicit grant for the capability. */
export function employmentCapabilityGranted(
  capability: EmploymentCapability,
  heldRoles: readonly string[],
  grants: ReadonlyMap<
    string,
    ReadonlySet<EmploymentCapability>
  > = EMPLOYMENT_CAPABILITY_GRANTS,
): boolean {
  return heldRoles.some((role) => grants.get(role)?.has(capability) === true);
}
