/**
 * BPA-DOMAIN-PERSISTENCE D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Pure verdict functions for feature 14 (features/feature-14-domain-persistence.md):
 * the persistence-contract comparer, the closed scope-class catalogue, scope
 * and namespace checks, migration review, the JSON extension boundary, exact
 * money, civil dates, cached-authority revalidation, tenant configuration
 * override resolution, tenant lifecycle edges, provisioning intent states,
 * enrolment withdrawal partitioning and the release-label guard.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route and grants no authority by itself: the
 * services in backend/src/domain-persistence and backend/src/enrollments gather
 * facts from tenant- and school-scoped queries and ask this module for the
 * verdict. The spec says the cross-cutting checks are verification functions
 * and CI gates, never HTTP routes.
 */

// ------------------------------------------------------------ scope classes

/** ScopeClass (Key Entities). The last three are the closed catalogue classes. */
export const SCOPE_CLASSES = [
  'TENANT',
  'SCHOOL',
  'RESOURCE',
  'PLATFORM_CATALOGUE',
  'PROVISIONING',
  'CONTROL_PLANE',
  'SYSTEM_IDENTITY_EMAIL',
] as const;
export type ScopeClass = (typeof SCOPE_CLASSES)[number];

/** STRUCT-CLOSED-CLASS: exactly three approved closed classes (DC-4 retired CONTROL_PLANE_GLOBAL). */
export const CLOSED_CATALOGUE_CLASSES: readonly ScopeClass[] = [
  'PLATFORM_CATALOGUE',
  'PROVISIONING',
  'CONTROL_PLANE',
  'SYSTEM_IDENTITY_EMAIL',
];

/** Store-only catalogue; no caller, provider or funding authority is granted. */
export const SYSTEM_IDENTITY_EMAIL_TABLES: readonly string[] = [
  'system_email_issuances',
  'system_email_effects',
  'system_email_audit',
  'system_email_budgets',
];

export interface TableScopeFacts {
  table: string;
  hasTenantId: boolean;
  /** ADR-006 leaf organization column present. */
  hasOrganizationId: boolean;
  /** Class declared in the migration header, if any. */
  declaredClass?: string | null;
  /** Owner named for a closed class. */
  owner?: string | null;
}

export type TableScopeVerdict =
  | { ok: true; scopeClass: ScopeClass }
  | {
      ok: false;
      reason:
        | 'MISSING_TENANT_WITHOUT_CLOSED_CLASS'
        | 'UNKNOWN_SCOPE_CLASS'
        | 'CLOSED_CLASS_WITHOUT_OWNER'
        | 'CLOSED_CLASS_WITH_TENANT_ID';
    };

/** FR-014: a table without tenant_id must declare an approved closed class; omission is never a wildcard. */
export function classifyTableScope(facts: TableScopeFacts): TableScopeVerdict {
  const declared = facts.declaredClass ?? null;
  if (declared === 'SYSTEM_IDENTITY_EMAIL') {
    if (!SYSTEM_IDENTITY_EMAIL_TABLES.includes(facts.table)) {
      return { ok: false, reason: 'UNKNOWN_SCOPE_CLASS' };
    }
    if (facts.hasTenantId)
      return { ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' };
  }
  if (declared !== null && !SCOPE_CLASSES.includes(declared as ScopeClass)) {
    return { ok: false, reason: 'UNKNOWN_SCOPE_CLASS' };
  }
  if (!facts.hasTenantId) {
    if (
      declared === null ||
      !CLOSED_CATALOGUE_CLASSES.includes(declared as ScopeClass)
    ) {
      return { ok: false, reason: 'MISSING_TENANT_WITHOUT_CLOSED_CLASS' };
    }
    if (!facts.owner)
      return { ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' };
    return { ok: true, scopeClass: declared as ScopeClass };
  }
  if (declared === 'PLATFORM_CATALOGUE') {
    // Global reference data carries no tenant data at all.
    return { ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' };
  }
  if (CLOSED_CATALOGUE_CLASSES.includes(declared as ScopeClass)) {
    if (!facts.owner)
      return { ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' };
    return { ok: true, scopeClass: declared as ScopeClass };
  }
  if (declared === 'RESOURCE') return { ok: true, scopeClass: 'RESOURCE' };
  return {
    ok: true,
    scopeClass: facts.hasOrganizationId ? 'SCHOOL' : 'TENANT',
  };
}

// --------------------------------------------------- persistence contract

export interface IntendedEntity {
  entity: string;
  fields: readonly string[];
}

export interface AppliedEntityContract {
  prismaFields: readonly string[];
  migrationFields: readonly string[];
  dtoFields: readonly string[];
}

export interface PersistenceContractVerdict {
  entity: string;
  status: 'IMPLEMENTED' | 'PROPOSAL';
  implementedFields: string[];
  proposalFields: string[];
}

/**
 * FR-001: a field counts as implemented only when the exact Prisma model, the
 * ordered migration and the DTO/OpenAPI all carry it. Anything else stays a
 * proposal and cannot count as implemented behaviour.
 */
export function comparePersistenceContract(
  intended: IntendedEntity,
  applied: AppliedEntityContract | null,
): PersistenceContractVerdict {
  const implementedFields: string[] = [];
  const proposalFields: string[] = [];
  for (const field of intended.fields) {
    const present =
      applied !== null &&
      applied.prismaFields.includes(field) &&
      applied.migrationFields.includes(field) &&
      applied.dtoFields.includes(field);
    (present ? implementedFields : proposalFields).push(field);
  }
  return {
    entity: intended.entity,
    status:
      proposalFields.length === 0 && applied !== null
        ? 'IMPLEMENTED'
        : 'PROPOSAL',
    implementedFields,
    proposalFields,
  };
}

// ----------------------------------------------------------- scope access

export interface ScopedPrincipal {
  tenantId: string | null | undefined;
  /** Leaf schools the principal's authorizing grants cover; empty = none. */
  organizationIds: readonly string[];
}

export interface ScopedRow {
  tenantId: string | null | undefined;
  organizationId?: string | null;
  scopeClass?: string | null;
}

/**
 * FR-003: identifiers are not authorization. A foreign tenant, a null scope or
 * a forged global class is denied before disclosure; the denial is opaque.
 */
export function evaluateScopedAccess(
  principal: ScopedPrincipal,
  row: ScopedRow,
  requiresSchool: boolean,
): 'ALLOW' | 'DENY_OPAQUE' {
  if (!principal.tenantId || !row.tenantId) return 'DENY_OPAQUE';
  if (
    row.scopeClass &&
    CLOSED_CATALOGUE_CLASSES.includes(row.scopeClass as ScopeClass)
  ) {
    return 'DENY_OPAQUE';
  }
  if (principal.tenantId !== row.tenantId) return 'DENY_OPAQUE';
  if (!requiresSchool) return 'ALLOW';
  if (!row.organizationId) return 'DENY_OPAQUE';
  return principal.organizationIds.includes(row.organizationId)
    ? 'ALLOW'
    : 'DENY_OPAQUE';
}

// -------------------------------------------------------------- namespaces

export const NAMESPACE_KINDS = [
  'TENANT',
  'SCHOOL',
  'PROVIDER_ACCOUNT',
  'PERIOD',
  'OPERATION',
] as const;
export type NamespaceKind = (typeof NAMESPACE_KINDS)[number];

/** FR-006: uniqueness is scoped to the true authority namespace. */
export function namespaceKey(
  kind: NamespaceKind,
  scope: readonly string[],
  value: string,
): string {
  if (scope.length === 0 || scope.some((part) => !part)) {
    throw new Error('namespace scope must be complete');
  }
  return [kind, ...scope, value].join('\u001f');
}

/** FR-006: a foreign link must stay inside the same namespace scope. */
export function isSameScopeLink(
  source: { tenantId: string; organizationId?: string | null },
  target: { tenantId: string; organizationId?: string | null },
): boolean {
  if (source.tenantId !== target.tenantId) return false;
  if (source.organizationId == null && target.organizationId == null) {
    return true;
  }
  return source.organizationId === target.organizationId;
}

// --------------------------------------------------------- migration review

export interface MigrationTableFacts {
  table: string;
  rlsEnabled: boolean;
  hasUsingPolicy: boolean;
  hasWithCheckPolicy: boolean;
  accessPaths: readonly string[];
  indexedAccessPaths: readonly string[];
  hasRestorePath: boolean;
  scope: TableScopeFacts;
}

export type MigrationReviewReason =
  | 'RLS_DISABLED'
  | 'USING_POLICY_MISSING'
  | 'WITH_CHECK_MISSING'
  | 'INDEX_MISSING'
  | 'RESTORE_PATH_MISSING'
  | 'SCOPE_INVALID';

/** FR-007: a table lacking RLS, WITH CHECK, an index or a restore path fails review. */
export function reviewMigrationTable(
  facts: MigrationTableFacts,
): MigrationReviewReason[] {
  const reasons: MigrationReviewReason[] = [];
  if (!facts.rlsEnabled) reasons.push('RLS_DISABLED');
  if (!facts.hasUsingPolicy) reasons.push('USING_POLICY_MISSING');
  if (!facts.hasWithCheckPolicy) reasons.push('WITH_CHECK_MISSING');
  if (facts.accessPaths.some((p) => !facts.indexedAccessPaths.includes(p))) {
    reasons.push('INDEX_MISSING');
  }
  if (!facts.hasRestorePath) reasons.push('RESTORE_PATH_MISSING');
  if (!classifyTableScope(facts.scope).ok) reasons.push('SCOPE_INVALID');
  return reasons;
}

// ------------------------------------------------------ JSON extension rule

/** Keys that are typed relational state and may never live in unvalidated JSON. */
export const JSON_FORBIDDEN_KEY_PATTERNS: readonly RegExp[] = [
  /(^|_)amount($|_)/i,
  /(^|_)currency($|_)/i,
  /(^|_)balance($|_)/i,
  /(^|_)status($|_)/i,
  /(^|_)state($|_)/i,
  /(^|_)role($|_)/i,
  /(^|_)permission(s)?($|_)/i,
  /(^|_)capabilit(y|ies)($|_)/i,
  /(^|_)authority($|_)/i,
  /(^|_)grant(s)?($|_)/i,
  /_id$/i,
];

export interface JsonExtensionFacts {
  column: string;
  keys: readonly string[];
  /** Keys that a query filters or joins on. */
  queriedKeys?: readonly string[];
  schemaVersion: number | null;
  hasValidator: boolean;
  hasIndexOrQueryPlan: boolean;
  hasMigrationCases: boolean;
}

export type JsonExtensionReason =
  | 'FORBIDDEN_KEY'
  | 'QUERIED_RELATIONSHIP'
  | 'UNVERSIONED'
  | 'VALIDATOR_MISSING'
  | 'INDEX_PLAN_MISSING'
  | 'MIGRATION_CASES_MISSING';

/** FR-008: amounts, authority, status and queried relationships are typed columns. */
export function reviewJsonExtension(facts: JsonExtensionFacts): {
  ok: boolean;
  reasons: JsonExtensionReason[];
  forbiddenKeys: string[];
} {
  const forbiddenKeys = facts.keys.filter((key) =>
    JSON_FORBIDDEN_KEY_PATTERNS.some((pattern) => pattern.test(key)),
  );
  const reasons: JsonExtensionReason[] = [];
  if (forbiddenKeys.length > 0) reasons.push('FORBIDDEN_KEY');
  if ((facts.queriedKeys ?? []).length > 0)
    reasons.push('QUERIED_RELATIONSHIP');
  if (facts.schemaVersion === null || facts.schemaVersion < 1) {
    reasons.push('UNVERSIONED');
  }
  if (!facts.hasValidator) reasons.push('VALIDATOR_MISSING');
  if (!facts.hasIndexOrQueryPlan) reasons.push('INDEX_PLAN_MISSING');
  if (!facts.hasMigrationCases) reasons.push('MIGRATION_CASES_MISSING');
  return { ok: reasons.length === 0, reasons, forbiddenKeys };
}

// -------------------------------------------------------------- exact money

const DECIMAL_STRING = /^-?(0|[1-9]\d*)(\.\d+)?$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

export interface ExactMoney {
  amount: string;
  currency: string;
}

/** FR-004: a Decimal JSON string is kept byte-identical; floats are refused. */
export function parseExactMoney(input: {
  amount: unknown;
  currency: unknown;
}): ExactMoney {
  if (typeof input.amount !== 'string' || !DECIMAL_STRING.test(input.amount)) {
    throw new Error('amount must be a decimal string');
  }
  if (
    typeof input.currency !== 'string' ||
    !CURRENCY_CODE.test(input.currency)
  ) {
    throw new Error('currency must be an ISO 4217 code');
  }
  return { amount: input.amount, currency: input.currency };
}

function toScaled(amount: string, scale: number): bigint {
  const negative = amount.startsWith('-');
  const [whole, fraction = ''] = (negative ? amount.slice(1) : amount).split(
    '.',
  );
  const scaled = BigInt(whole + fraction.padEnd(scale, '0'));
  return negative ? -scaled : scaled;
}

function fromScaled(value: bigint, scale: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value)
    .toString()
    .padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = scale > 0 ? digits.slice(digits.length - scale) : '';
  const text = fraction ? `${whole}.${fraction}` : whole;
  return negative ? `-${text}` : text;
}

/**
 * FR-004: summing is exact (integer arithmetic at the widest scale) and never
 * combines currencies; a versioned conversion is a separate, explicit step.
 */
export function sumExactMoney(
  items: readonly ExactMoney[],
): ExactMoney | { error: 'CURRENCY_MIX_REJECTED' | 'EMPTY' } {
  if (items.length === 0) return { error: 'EMPTY' };
  const currency = items[0].currency;
  if (items.some((item) => item.currency !== currency)) {
    return { error: 'CURRENCY_MIX_REJECTED' };
  }
  const scale = Math.max(
    ...items.map((item) => (item.amount.split('.')[1] ?? '').length),
  );
  const total = items.reduce(
    (acc, item) => acc + toScaled(item.amount, scale),
    0n,
  );
  return { amount: fromScaled(total, scale), currency };
}

/** FR-004: a country default never reinterprets a stored currency. */
export function displayCurrency(
  stored: ExactMoney,
  _countryDefaultCurrency: string,
): string {
  return stored.currency;
}

// ------------------------------------------------------------- civil dates

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET_INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** FR-005: a stored civil date is returned unchanged whatever the device offset. */
export function readCivilDate(
  stored: string,
  _deviceOffsetMinutes: number,
): string {
  if (!CIVIL_DATE.test(stored)) throw new Error('not a civil date');
  return stored;
}

/** FR-005: an instant must carry an explicit offset. */
export function isOffsetInstant(value: string): boolean {
  return OFFSET_INSTANT.test(value) && !Number.isNaN(Date.parse(value));
}

/** FR-005: the school civil day of an instant, in the school's IANA zone (DST aware). */
export function schoolCivilDay(instant: Date, schoolTimeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: schoolTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export interface CalendarVersion {
  version: number;
  effectiveFrom: string;
}

/** FR-005 / FR-012: a historical civil day keeps the calendar version effective then. */
export function calendarVersionFor(
  versions: readonly CalendarVersion[],
  civilDay: string,
): CalendarVersion | null {
  return (
    [...versions]
      .filter((v) => v.effectiveFrom <= civilDay)
      .sort((a, b) =>
        a.effectiveFrom === b.effectiveFrom
          ? b.version - a.version
          : a.effectiveFrom < b.effectiveFrom
            ? 1
            : -1,
      )[0] ?? null
  );
}

// ------------------------------------------- local data never is authority

export interface CachedAuthority {
  roles: readonly string[];
  settlementState: string | null;
}

/**
 * FR-002: on reconnect the server state wins; a cached role or settlement flag
 * is ignored as authority while the queued intent itself is preserved for
 * server revalidation.
 */
export function reconcileOnReconnect<TIntent>(
  _cached: CachedAuthority,
  server: CachedAuthority,
  queuedIntent: TIntent,
): { authority: CachedAuthority; intent: TIntent; revalidate: true } {
  return {
    authority: {
      roles: [...server.roles],
      settlementState: server.settlementState,
    },
    intent: queuedIntent,
    revalidate: true,
  };
}

// ------------------------------------------------ tenant config overrides

export interface ConfigOverrideRow {
  tenantId: string;
  organizationId: string;
  key: string;
  version: number;
  effectiveFrom: string;
  value: unknown;
}

/**
 * FR-012: missing tenant scope never selects an override (it falls back to
 * the immutable catalogue row); the override effective on the civil day wins.
 */
export function resolveTenantOverride(
  scope: { tenantId: string | null; organizationId: string | null },
  key: string,
  civilDay: string,
  overrides: readonly ConfigOverrideRow[],
): ConfigOverrideRow | null {
  if (!scope.tenantId || !scope.organizationId) return null;
  return (
    overrides
      .filter(
        (row) =>
          row.tenantId === scope.tenantId &&
          row.organizationId === scope.organizationId &&
          row.key === key &&
          row.effectiveFrom <= civilDay,
      )
      .sort((a, b) => b.version - a.version)[0] ?? null
  );
}

// ------------------------------------------------------- tenant lifecycle

/** BLUEPRINT 3.7 lifecycle states (explicit versioned transitions, not a flag). */
export const TENANT_LIFECYCLE_STATES = [
  'PENDING',
  'ACTIVE',
  'RESTRICTED',
  'SUSPENDED',
  'CANCELED',
  'ARCHIVED',
] as const;
export type TenantLifecycleState = (typeof TENANT_LIFECYCLE_STATES)[number];

/**
 * States from which ARCHIVE is an allowed edge. The spec fixes only that
 * ACTIVE -> ARCHIVED is forbidden and that archive applies to an "inactive"
 * tenant; which states count as inactive is not decided (open question), so
 * the set is EMPTY and every archive is refused until the owner names it.
 */
export const ARCHIVE_ALLOWED_FROM: readonly TenantLifecycleState[] = [];

export type LifecycleEdgeVerdict =
  | { allowed: true }
  | {
      allowed: false;
      reason: 'FORBIDDEN_EDGE' | 'NOT_ARCHIVED' | 'UNDECIDED_EDGE';
    };

/** FR-011: each edge is explicit; ACTIVE -> ARCHIVED is forbidden. */
export function evaluateArchiveEdge(
  from: TenantLifecycleState | null,
): LifecycleEdgeVerdict {
  if (from === 'ACTIVE' || from === 'ARCHIVED') {
    return { allowed: false, reason: 'FORBIDDEN_EDGE' };
  }
  if (from === null || !ARCHIVE_ALLOWED_FROM.includes(from)) {
    return { allowed: false, reason: 'UNDECIDED_EDGE' };
  }
  return { allowed: true };
}

/** FR-011: restore applies only to an archived tenant and returns it to the archived-from state. */
export function evaluateRestoreEdge(
  current: TenantLifecycleState | null,
  archivedFrom: TenantLifecycleState | null,
):
  | { allowed: true; to: TenantLifecycleState }
  | { allowed: false; reason: 'NOT_ARCHIVED' } {
  if (current !== 'ARCHIVED' || archivedFrom === null) {
    return { allowed: false, reason: 'NOT_ARCHIVED' };
  }
  return { allowed: true, to: archivedFrom };
}

/** FR-011: archive stops new effects only; it never erases pending recovery or audit. */
export function archivedTenantAllowsEffect(
  effect: 'NEW_EFFECT' | 'RECONCILE_INITIATED_EFFECT' | 'AUDIT_READ',
): boolean {
  return effect !== 'NEW_EFFECT';
}

// ---------------------------------------------------- tenant provisioning

export const PROVISIONING_STATES = [
  'PENDING',
  'COMMITTED',
  'ABANDONED',
  'FAILED',
] as const;
export type ProvisioningState = (typeof PROVISIONING_STATES)[number];

export const PROVISIONING_TOPOLOGIES = ['STANDALONE', 'GROUP'] as const;
export type ProvisioningTopology = (typeof PROVISIONING_TOPOLOGIES)[number];

/** LB-06-F07: only the standalone topology is decided for production. */
export const SUPPORTED_PROVISIONING_TOPOLOGIES: readonly ProvisioningTopology[] =
  ['STANDALONE'];

export interface ProvisioningIntentFacts {
  state: ProvisioningState;
  subjectHash: string;
  requestDigest: string;
}

export type ProvisioningDecision =
  | { action: 'CREATE' }
  | { action: 'REPLAY'; state: ProvisioningState }
  | { action: 'RESUME' }
  | { action: 'REFUSE'; reason: 'SUBJECT_MISMATCH' | 'REQUEST_MISMATCH' };

/**
 * FR-013: one intent, one aggregate. A replay returns the same outcome, a
 * swapped subject or changed request under the same intent is refused, and a
 * PENDING/ABANDONED/FAILED intent resumes the same aggregate.
 */
export function decideProvisioning(
  existing: ProvisioningIntentFacts | null,
  incoming: { subjectHash: string; requestDigest: string },
): ProvisioningDecision {
  if (!existing) return { action: 'CREATE' };
  if (existing.subjectHash !== incoming.subjectHash) {
    return { action: 'REFUSE', reason: 'SUBJECT_MISMATCH' };
  }
  if (existing.requestDigest !== incoming.requestDigest) {
    return { action: 'REFUSE', reason: 'REQUEST_MISMATCH' };
  }
  if (existing.state === 'COMMITTED') {
    return { action: 'REPLAY', state: existing.state };
  }
  return { action: 'RESUME' };
}

/** FR-013: caller-supplied privilege (role, subject, owner) is never accepted. */
export const PROVISIONING_FORBIDDEN_INPUT_KEYS: readonly string[] = [
  'role',
  'roles',
  'owner_user_id',
  'subject',
  'user_id',
  'tenant_id',
  'trial',
  'curriculum',
];

export function findPrivilegeInjection(
  body: Record<string, unknown>,
): string[] {
  return PROVISIONING_FORBIDDEN_INPUT_KEYS.filter((key) => key in body);
}

// ------------------------------------------------------ learner withdrawal

/**
 * Withdrawal reason codes. BLUEPRINT 7.6: involuntary exclusion stays disabled
 * until BP-CONDUCT-001, so only the voluntary code is admitted; any further
 * code is an open question.
 */
export const WITHDRAW_REASON_CODES = ['VOLUNTARY'] as const;
export type WithdrawReasonCode = (typeof WITHDRAW_REASON_CODES)[number];

/** Data Model table `membership_end_events.membership_kind`. */
export const MEMBERSHIP_KINDS = ['enrolment', 'bed', 'transport'] as const;
export type MembershipKind = (typeof MEMBERSHIP_KINDS)[number];

export const RETAINED_HISTORY_CLASSES = [
  'financial',
  'academic',
  'audit',
  'obligations',
] as const;

export interface LearnerRecordFact {
  kind: string;
  id: string;
  active: boolean;
}

/** FR-010: only active operational memberships close; everything else is retained. */
export function partitionWithdrawal(records: readonly LearnerRecordFact[]): {
  close: LearnerRecordFact[];
  retain: LearnerRecordFact[];
} {
  const close: LearnerRecordFact[] = [];
  const retain: LearnerRecordFact[] = [];
  for (const record of records) {
    const closable =
      record.active && MEMBERSHIP_KINDS.includes(record.kind as MembershipKind);
    (closable ? close : retain).push(record);
  }
  return { close, retain };
}

/** FR-010: an allegation never converts a voluntary withdrawal into exclusion. */
export function exitKindAfterAllegation(
  current: 'VOLUNTARY_WITHDRAWAL',
  _allegationRecorded: boolean,
): 'VOLUNTARY_WITHDRAWAL' {
  return current;
}

/** FR-010: no score, attendance or balance change progresses a learner automatically. */
export function automaticProgressionFrom(_change: {
  kind: 'score' | 'attendance' | 'balance';
}): null {
  return null;
}

export const LIFECYCLE_DECISIONS = [
  'promotion',
  'repetition',
  'graduation',
  'withdrawal',
  're-entry',
  'standing',
  'probation',
  'deferral',
] as const;

/** FR-010 / BP-BLUEPRINT-0548: report omitted independent decisions as distinct missing requirements. */
export function reconcileLifecycleMapping(mapped: readonly string[]): {
  complete: boolean;
  missing: string[];
} {
  const missing = LIFECYCLE_DECISIONS.filter((d) => !mapped.includes(d));
  return { complete: missing.length === 0, missing: [...missing] };
}

/** FR-010: none of the other decisions implicitly creates probation. */
export function impliedDecisions(_decision: string): string[] {
  return [];
}

// ---------------------------------------------------------- release labels

export const RELEASE_LABEL_CLAIMS = [
  'LOCAL_GREEN',
  'RELEASE_READY',
  'PRODUCTION_COMPLETE',
] as const;
export type ReleaseLabelClaim = (typeof RELEASE_LABEL_CLAIMS)[number];

export const RELEASE_REQUIRED_RECEIPTS = [
  'signing',
  'domain',
  'provider',
  'legal',
  'activation',
] as const;

/** FR-009: a release-ready or production-complete claim needs every receipt. */
export function evaluateReleaseLabel(
  claim: ReleaseLabelClaim,
  presentReceipts: readonly string[],
): { allowed: boolean; missing: string[] } {
  if (claim === 'LOCAL_GREEN') return { allowed: true, missing: [] };
  const missing = RELEASE_REQUIRED_RECEIPTS.filter(
    (receipt) => !presentReceipts.includes(receipt),
  );
  return { allowed: missing.length === 0, missing: [...missing] };
}

/** FR-009: device or distribution signals never manufacture server authority. */
export function authorityFromClientSignal(_signal: {
  kind:
    'certificate' | 'local_presence' | 'device_risk' | 'distribution_metadata';
  valid: boolean;
}): {
  grantsAuthority: false;
  grantsTelemetry: false;
  grantsAvailability: false;
} {
  return {
    grantsAuthority: false,
    grantsTelemetry: false,
    grantsAvailability: false,
  };
}
