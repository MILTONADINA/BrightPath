/**
 * PWA per-journey partitions (feature 27 FR-009, US-27.3;
 * BP-PWA-OFFLINE-BOUNDARY-001).
 *
 * PWA offline support is supplemental and partitioned by approved journey.
 * Each admitted journey declares its own IndexedDB stores, projection and
 * intent types, a retention rule and a purge rule, and no store or cache
 * resource is shared across journeys. Stores are namespaced per journey and
 * keyed to one principal, tenant and leaf school, and are purged on sign-out,
 * revocation and profile withdrawal.
 *
 * Owner decision O-27-2: release 1 admits no PWA journey, so
 * PWA_JOURNEY_DECLARATIONS is empty and every function here is a no-op that
 * returns nothing. Database deletion goes only through offline-purge.ts (the
 * one module INV-STORAGE-009 lets touch IndexedDB). Adding a declaration is a
 * release-profile change with its own custody record and receipt.
 */
import { purgeOfflineDatabases } from "./offline-purge";
import {
  PWA_ADMITTED_JOURNEYS,
  isSignedPrivateUrl,
  pwaModeEnabled,
  type PwaJourneyPartition,
} from "./portal-offline-custody";

/** How long a journey's stores may hold data. */
export type PwaRetentionRule =
  | { readonly kind: "session" }
  | { readonly kind: "max_age"; readonly maxAgeHours: number };

/** Events that purge a journey's stores. */
export type PwaPurgeTrigger = "sign_out" | "revocation" | "profile_withdrawal" | "user_clear";

/** Every journey must purge on all of these (Security, Privacy & Offline). */
export const REQUIRED_PURGE_TRIGGERS: readonly PwaPurgeTrigger[] = Object.freeze([
  "sign_out",
  "revocation",
  "profile_withdrawal",
]);

/** A journey partition with its declared retention and purge rules. */
export interface PwaJourneyDeclaration extends PwaJourneyPartition {
  readonly projectionTypes: readonly string[];
  readonly retention: PwaRetentionRule;
  readonly purgeOn: readonly PwaPurgeTrigger[];
}

/** Input to the validator: retention and purge may be missing (rejected). */
export type PwaJourneyDraft = PwaJourneyPartition &
  Partial<Pick<PwaJourneyDeclaration, "projectionTypes" | "retention" | "purgeOn">>;

/** Declared journeys (O-27-2: none in release 1). */
export const PWA_JOURNEY_DECLARATIONS: readonly PwaJourneyDeclaration[] = Object.freeze([]);

export type PartitionViolation =
  | { readonly kind: "duplicate_journey"; readonly journeyId: string }
  | { readonly kind: "shared_store"; readonly store: string; readonly journeys: readonly string[] }
  | { readonly kind: "shared_cache_resource"; readonly resource: string; readonly journeys: readonly string[] }
  | { readonly kind: "signed_cache_resource"; readonly journeyId: string; readonly resource: string }
  | { readonly kind: "missing_retention"; readonly journeyId: string }
  | { readonly kind: "missing_purge_rule"; readonly journeyId: string; readonly trigger: PwaPurgeTrigger }
  | { readonly kind: "undeclared_admitted_journey"; readonly journeyId: string };

function sharedAcross(
  journeys: readonly PwaJourneyDraft[],
  pick: (j: PwaJourneyDraft) => readonly string[],
): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  for (const journey of journeys) {
    for (const item of new Set(pick(journey))) {
      owners.set(item, [...(owners.get(item) ?? []), journey.journeyId]);
    }
  }
  return new Map([...owners].filter(([, ids]) => ids.length > 1));
}

function validRetention(rule: PwaRetentionRule | undefined): boolean {
  if (!rule) return false;
  if (rule.kind === "session") return true;
  return rule.kind === "max_age" && Number.isFinite(rule.maxAgeHours) && rule.maxAgeHours > 0;
}

/**
 * FR-009: every way a set of journey declarations breaks the partition
 * contract. Empty means valid (always the case for the empty V1 set).
 */
export function partitionViolations(
  declarations: readonly PwaJourneyDraft[] = PWA_JOURNEY_DECLARATIONS,
  admitted: readonly PwaJourneyPartition[] = PWA_ADMITTED_JOURNEYS,
): PartitionViolation[] {
  const violations: PartitionViolation[] = [];
  const seen = new Set<string>();
  for (const journey of declarations) {
    if (seen.has(journey.journeyId)) violations.push({ kind: "duplicate_journey", journeyId: journey.journeyId });
    seen.add(journey.journeyId);
    if (!validRetention(journey.retention)) violations.push({ kind: "missing_retention", journeyId: journey.journeyId });
    for (const trigger of REQUIRED_PURGE_TRIGGERS) {
      if (!journey.purgeOn?.includes(trigger)) {
        violations.push({ kind: "missing_purge_rule", journeyId: journey.journeyId, trigger });
      }
    }
    for (const resource of journey.cacheResources) {
      if (isSignedPrivateUrl(resource)) {
        violations.push({ kind: "signed_cache_resource", journeyId: journey.journeyId, resource });
      }
    }
  }
  for (const [store, journeys] of sharedAcross(declarations, (j) => j.stores)) {
    violations.push({ kind: "shared_store", store, journeys });
  }
  for (const [resource, journeys] of sharedAcross(declarations, (j) => j.cacheResources)) {
    violations.push({ kind: "shared_cache_resource", resource, journeys });
  }
  for (const journey of admitted) {
    if (!seen.has(journey.journeyId)) {
      violations.push({ kind: "undeclared_admitted_journey", journeyId: journey.journeyId });
    }
  }
  return violations;
}

/** Principal, tenant and leaf school a journey store is bound to. */
export interface JourneyScope {
  readonly principalId: string;
  readonly tenantId: string;
  readonly organizationId: string;
}

export const PWA_STORE_PREFIX = "bp-pwa:";

/** Namespace prefix of every store of one journey, for every principal. */
export function journeyNamespacePrefix(journeyId: string): string {
  return `${PWA_STORE_PREFIX}${encodeURIComponent(journeyId)}:`;
}

/**
 * Database name of one journey store for one principal, tenant and leaf
 * school; null when the scope is not fully bound (nothing may be stored).
 */
export function journeyStoreName(journeyId: string, store: string, scope: JourneyScope): string | null {
  if (!scope.principalId || !scope.tenantId || !scope.organizationId) return null;
  return (
    journeyNamespacePrefix(journeyId) +
    [store, scope.principalId, scope.tenantId, scope.organizationId].map(encodeURIComponent).join(":")
  );
}

/** Declarations that are admitted now; empty when the partitions are invalid. */
export function activeJourneys(
  declarations: readonly PwaJourneyDeclaration[] = PWA_JOURNEY_DECLARATIONS,
  admitted: readonly PwaJourneyPartition[] = PWA_ADMITTED_JOURNEYS,
): PwaJourneyDeclaration[] {
  if (!pwaModeEnabled(admitted) || partitionViolations(declarations, admitted).length > 0) return [];
  const admittedIds = new Set(admitted.map((j) => j.journeyId));
  return declarations.filter((j) => admittedIds.has(j.journeyId));
}

/** One locally held intent awaiting a new online action. */
export interface PwaIntentEntry {
  readonly journeyId: string;
  readonly intentType: string;
  readonly intentId: string;
  readonly url?: string;
}

/**
 * FR-010 / US-27.3: the replay inventory lists only intents of an admitted,
 * validly declared journey with a declared intent type; unrelated routes,
 * signed private URLs and generic writes are never listed.
 */
export function replayInventory(
  intents: readonly PwaIntentEntry[],
  declarations: readonly PwaJourneyDeclaration[] = PWA_JOURNEY_DECLARATIONS,
  admitted: readonly PwaJourneyPartition[] = PWA_ADMITTED_JOURNEYS,
): PwaIntentEntry[] {
  const journeys = new Map(activeJourneys(declarations, admitted).map((j) => [j.journeyId, j]));
  return intents.filter((intent) => {
    const journey = journeys.get(intent.journeyId);
    if (!journey || !journey.intentTypes.includes(intent.intentType)) return false;
    return intent.url === undefined || !isSignedPrivateUrl(intent.url);
  });
}

export interface JourneyPurgeOptions {
  readonly declarations?: readonly PwaJourneyDeclaration[];
  readonly admitted?: readonly PwaJourneyPartition[];
  readonly purge?: (names: readonly string[], prefixes: readonly string[]) => Promise<void>;
}

/**
 * Purges the stores of every journey whose purge rule names [trigger]: one
 * principal's stores when [scope] is given, every principal's otherwise.
 * Returns the purged journey ids; a no-op while PWA mode is off (start-up
 * and sign-out already delete every database then).
 */
export async function purgeJourneyStores(
  trigger: PwaPurgeTrigger,
  scope?: JourneyScope,
  options: JourneyPurgeOptions = {},
): Promise<string[]> {
  const declarations = options.declarations ?? PWA_JOURNEY_DECLARATIONS;
  const admitted = options.admitted ?? PWA_ADMITTED_JOURNEYS;
  if (!pwaModeEnabled(admitted)) return [];
  const doomed = declarations.filter((j) => trigger === "user_clear" || j.purgeOn.includes(trigger));
  if (doomed.length === 0) return [];
  const names = scope
    ? doomed.flatMap((j) => j.stores.map((s) => journeyStoreName(j.journeyId, s, scope)))
    : [];
  const prefixes = scope ? [] : doomed.map((j) => journeyNamespacePrefix(j.journeyId));
  await (options.purge ?? purgeOfflineDatabases)(
    names.filter((n): n is string => n !== null),
    prefixes,
  );
  return doomed.map((j) => j.journeyId);
}
