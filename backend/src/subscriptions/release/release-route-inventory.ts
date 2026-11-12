import { RELEASE_OPERATION_CATALOGUE } from './release-operation-catalogue';

/**
 * Feature 93 (US-93.2, SC-004) - route inventory of prototype handlers.
 *
 * Every checked-in prototype handler is listed with its disposition. The
 * inventory spec asserts each one is bound to a catalogued operation that the
 * active profile does not admit and is excluded from OpenAPI.
 */
export interface PrototypeRouteEntry {
  method: 'GET' | 'POST';
  path: string;
  catalogue_operation_id: string;
  disposition: 'UNAVAILABLE_UNTIL_ENABLED' | 'REPLACED';
  replaced_by?: string;
  excluded_from_openapi: true;
}

export const PROTOTYPE_ROUTE_INVENTORY: readonly PrototypeRouteEntry[] = [
  {
    method: 'POST',
    path: '/entitlements/subscription',
    catalogue_operation_id: 'saas.subscription.create',
    disposition: 'UNAVAILABLE_UNTIL_ENABLED',
    excluded_from_openapi: true,
  },
  {
    method: 'POST',
    path: '/entitlements/subscription/cancel',
    catalogue_operation_id: 'saas.subscription.cancel_legacy',
    disposition: 'REPLACED',
    replaced_by: 'saas.subscription.cancel',
    excluded_from_openapi: true,
  },
];

/** Prototype bindings in the catalogue that the inventory does not list. */
export function uninventoriedPrototypes(): string[] {
  const listed = new Set(
    PROTOTYPE_ROUTE_INVENTORY.map((r) => r.catalogue_operation_id),
  );
  return RELEASE_OPERATION_CATALOGUE.filter(
    (b) => b.prototype && !listed.has(b.catalogue_operation_id),
  ).map((b) => b.catalogue_operation_id);
}

/**
 * Feature 93 (US-93.2, FR-003) - inventory of every non-prototype route and
 * job bound to a catalogue operation. Each entry names the guards that sit in
 * front of it; ReleaseOperationGuard is always among them, so the route is
 * denied until the active profile admits its exact operation id.
 */
export interface GatedRouteEntry {
  method: 'GET' | 'POST';
  path: string;
  catalogue_operation_id: string;
  kind: 'read' | 'mutation' | 'job';
  guards: readonly string[];
  /** Per-principal @Throttle override on a mutation (shared tiers). */
  throttled: boolean;
}

const OPERATOR = ['SupabaseGuard', 'RolesGuard', 'ReleaseOperationGuard'];
const route = (
  method: GatedRouteEntry['method'],
  path: string,
  catalogue_operation_id: string,
  kind: GatedRouteEntry['kind'],
  guards: readonly string[] = OPERATOR,
): GatedRouteEntry => ({
  method,
  path,
  catalogue_operation_id,
  kind,
  guards,
  throttled: kind === 'mutation',
});

export const GATED_ROUTE_INVENTORY: readonly GatedRouteEntry[] = [
  route(
    'POST',
    '/subscription/cancellations',
    'saas.subscription.cancel',
    'mutation',
  ),
  route('GET', '/subscription/standing', 'saas.subscription.read', 'read'),
  route(
    'POST',
    '/platform/subscriptions/:id/renewals',
    'saas.subscription.renew',
    'mutation',
  ),
  route(
    'GET',
    '/platform/subscriptions/:id/terms',
    'saas.subscription.terms.list',
    'read',
  ),
  route(
    'POST',
    '/platform/subscriptions/:id/collection-intents/:intentId/reconciliation',
    'saas.collection_intent.reconcile',
    'mutation',
  ),
  route(
    'POST',
    '/platform/subscriptions/:id/past-due',
    'saas.subscription.past_due.enter',
    'mutation',
  ),
  route(
    'POST',
    '/platform/subscriptions/:id/past-due/clear',
    'saas.subscription.past_due.clear',
    'mutation',
  ),
  route(
    'POST',
    '/platform/subscriptions/:id/reactivation',
    'saas.subscription.reactivate',
    'mutation',
  ),
  route(
    'GET',
    '/platform/subscriptions/renewals-due',
    'saas.subscription.renewals_due.list',
    'read',
  ),
  route(
    'GET',
    '/platform/subscriptions/collection-intents',
    'saas.collection_intent.list',
    'read',
  ),
  route(
    'GET',
    '/platform/subscriptions/:id/reactivation-eligibility',
    'saas.subscription.reactivation_eligibility.read',
    'read',
  ),
  route(
    'GET',
    '/platform/release/operations',
    'release.operations.list',
    'read',
  ),
  // Cron: authenticated by its secret and lease-fenced, not throttled.
  route(
    'GET',
    '/internal/cron/subscription-lifecycle',
    'saas.subscription.lifecycle_cron',
    'job',
    ['CronSecretGuard', 'ReleaseOperationGuard'],
  ),
];

/**
 * Catalogue bindings with a route that neither inventory lists, plus inventory
 * entries whose method/path disagree with their catalogue binding. Both must
 * be empty.
 */
export function gatedRouteInventoryDrift(): string[] {
  const drift: string[] = [];
  const gated = new Map(
    GATED_ROUTE_INVENTORY.map((r) => [r.catalogue_operation_id, r]),
  );
  const prototypes = new Set(
    PROTOTYPE_ROUTE_INVENTORY.map((r) => r.catalogue_operation_id),
  );
  for (const b of RELEASE_OPERATION_CATALOGUE) {
    if (!b.path || prototypes.has(b.catalogue_operation_id)) continue;
    const entry = gated.get(b.catalogue_operation_id);
    if (!entry) drift.push(`${b.catalogue_operation_id}: not inventoried`);
    else if (entry.method !== b.method || entry.path !== b.path)
      drift.push(`${b.catalogue_operation_id}: route mismatch`);
  }
  for (const entry of GATED_ROUTE_INVENTORY) {
    if (
      !RELEASE_OPERATION_CATALOGUE.some(
        (b) => b.catalogue_operation_id === entry.catalogue_operation_id,
      )
    )
      drift.push(`${entry.catalogue_operation_id}: not catalogued`);
    if (!entry.guards.includes('ReleaseOperationGuard'))
      drift.push(`${entry.catalogue_operation_id}: ungated`);
  }
  return drift;
}
