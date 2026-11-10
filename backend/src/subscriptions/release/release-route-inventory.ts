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
