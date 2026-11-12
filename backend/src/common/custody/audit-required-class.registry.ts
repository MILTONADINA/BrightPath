/**
 * Feature 26 FR-001 / FR-003 (BP-AUDIT-ATOMICITY-001).
 *
 * "Audit required" is declared here, never opted into by a caller. Every
 * audit class a protected path may write is a closed entry with one
 * treatment. An undeclared class resolves to UNDECLARED and every consumer
 * denies it: it is never assumed atomic and never silently best-effort.
 *
 * Treatments:
 *  - ATOMIC_WITH_MUTATION: FR-001. The reversible business transition and its
 *    minimum append-only audit/outbox fact commit in one transaction or the
 *    transition rolls back with AUDIT.FACT.UNAVAILABLE.
 *  - PRE_ATTEMPT_REQUIRED: FR-003. A durable reservation/attempt fact must
 *    exist before an irreversible provider request; after initiation an audit
 *    failure stops new effects and leaves the outcome to reconciliation.
 *  - PROFILE_ROUTINE: FR-003 last sentence. Routine read/denial classes whose
 *    treatment is explicit profile policy (ROUTINE_AUDIT_PROFILE_POLICY), never
 *    silently assumed atomic.
 */

export type AuditTreatment =
  | 'ATOMIC_WITH_MUTATION'
  | 'PRE_ATTEMPT_REQUIRED'
  | 'PROFILE_ROUTINE';

export interface AuditClassDeclaration {
  /** Stable class id written to audit_logs.resource_type. */
  auditClass: string;
  treatment: AuditTreatment;
  /** True when the fact must name the school (organization) it belongs to. */
  schoolScoped: boolean;
  /** Where the declaration comes from, so a reviewer can re-check it. */
  source: string;
}

/**
 * Closed registry. Entries are limited to classes the codebase or feature 26
 * already fixes as must-audit; every other class stays UNDECLARED (deny) until
 * its owning feature declares it here (see notes.md open questions).
 */
export const AUDIT_REQUIRED_CLASSES: readonly AuditClassDeclaration[] = [
  // Money ledger rows: MONEY_AUDIT_RESOURCE_TYPES (audit-money.constants.ts)
  // already refuse to report a money movement unaudited (INV-SEC-010).
  {
    auditClass: 'Payment',
    treatment: 'ATOMIC_WITH_MUTATION',
    schoolScoped: true,
    source: 'audit-money.constants.ts MONEY_AUDIT_RESOURCE_TYPES',
  },
  {
    auditClass: 'PaymentReversal',
    treatment: 'ATOMIC_WITH_MUTATION',
    schoolScoped: true,
    source: 'audit-money.constants.ts MONEY_AUDIT_RESOURCE_TYPES',
  },
  {
    auditClass: 'Refund',
    treatment: 'ATOMIC_WITH_MUTATION',
    schoolScoped: true,
    source: 'audit-money.constants.ts MONEY_AUDIT_RESOURCE_TYPES',
  },
  // FR-003: the durable reservation/attempt fact itself.
  {
    auditClass: 'ProviderAttempt',
    treatment: 'PRE_ATTEMPT_REQUIRED',
    schoolScoped: true,
    source: 'feature-26 FR-003',
  },
  // FR-003: routine classes whose treatment the profile names.
  {
    auditClass: 'RoutineRead',
    treatment: 'PROFILE_ROUTINE',
    schoolScoped: false,
    source: 'feature-26 FR-003 (routine read)',
  },
  {
    auditClass: 'AuthorizationDenial',
    treatment: 'PROFILE_ROUTINE',
    schoolScoped: false,
    source: 'feature-26 FR-003 (routine denial); CLAUDE.md rule 8',
  },
];

const BY_CLASS: ReadonlyMap<string, AuditClassDeclaration> = new Map(
  AUDIT_REQUIRED_CLASSES.map((d) => [d.auditClass, d] as const),
);

export type AuditClassResolution =
  | { declared: true; declaration: AuditClassDeclaration }
  | { declared: false; reason: 'UNDECLARED' };

/** Resolve a class against the closed registry. Unknown → UNDECLARED. */
export function resolveAuditClass(auditClass: unknown): AuditClassResolution {
  if (typeof auditClass !== 'string' || auditClass.length === 0) {
    return { declared: false, reason: 'UNDECLARED' };
  }
  const declaration = BY_CLASS.get(auditClass);
  return declaration
    ? { declared: true, declaration }
    : { declared: false, reason: 'UNDECLARED' };
}

/** True only for a declared class with exactly the expected treatment. */
export function hasTreatment(
  auditClass: unknown,
  treatment: AuditTreatment,
): boolean {
  const r = resolveAuditClass(auditClass);
  return r.declared && r.declaration.treatment === treatment;
}

/**
 * Profile policy for PROFILE_ROUTINE classes. Closed map keyed by release
 * profile id. The values mirror today's AuditService behaviour (a routine
 * read/denial log is warn-logged on failure and never blocks); an unknown
 * profile or class resolves to UNDECLARED, never to ATOMIC.
 */
export type RoutineAuditPolicy = 'NON_ATOMIC_LOGGED';

export const ROUTINE_AUDIT_PROFILE_POLICY: Readonly<
  Record<string, Readonly<Record<string, RoutineAuditPolicy>>>
> = {
  FIRST_SCHOOL_PORTAL_V1: {
    RoutineRead: 'NON_ATOMIC_LOGGED',
    AuthorizationDenial: 'NON_ATOMIC_LOGGED',
  },
};

export type RoutinePolicyResolution =
  | { declared: true; policy: RoutineAuditPolicy; assumedAtomic: false }
  | { declared: false; reason: 'UNDECLARED'; assumedAtomic: false };

export function resolveRoutineAuditPolicy(
  profileId: string,
  auditClass: string,
): RoutinePolicyResolution {
  if (!hasTreatment(auditClass, 'PROFILE_ROUTINE')) {
    return { declared: false, reason: 'UNDECLARED', assumedAtomic: false };
  }
  const profile = Object.prototype.hasOwnProperty.call(
    ROUTINE_AUDIT_PROFILE_POLICY,
    profileId,
  )
    ? ROUTINE_AUDIT_PROFILE_POLICY[profileId]
    : undefined;
  const policy =
    profile && Object.prototype.hasOwnProperty.call(profile, auditClass)
      ? profile[auditClass]
      : undefined;
  return policy
    ? { declared: true, policy, assumedAtomic: false }
    : { declared: false, reason: 'UNDECLARED', assumedAtomic: false };
}
