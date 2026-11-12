/**
 * Feature 59 (asset and stock model) capability vocabulary. One id per
 * operation; ids are the only authority names the feature's services check.
 * Grants stay deny-by-default: an id with no grant source refuses (see
 * assets/asset-capability.helper.ts). A role label alone never confers one.
 */
export const ASSET_STOCK_CAPABILITIES = [
  'asset.stock.movement.append',
  'asset.stock.reservation.manage',
  'asset.stock.balance.read',
  'asset.stock.count.record',
  'asset.stock.correction.approve',
  'asset.stock.item.classify',
  'asset.category.policy.publish',
  'asset.class.approval.declare',
  // US-59.1/US-59.2/US-59.4 reads and custody outcomes. None of these ids has a
  // grant source in assets/asset-capability.helper.ts, so each is refused for
  // every caller until OWNER-GRANT-001 declares who holds it.
  'asset.valuation.read',
  'asset.register.read',
  'asset.custody.history.read',
  'asset.custody.outcome.read',
  'asset.custody.outcome.reject',
  'asset.custody.outcome.cancel',
  'asset.custody.outcome.mark-indeterminate',
  'asset.stock.ledger.read',
  // FR-004/FR-005: acquisition records and versioned condition/location.
  // FR-009: detect-only projection reconciliation trigger. No grant source
  // (deny by default until OWNER-GRANT-001).
  'asset.acquisition.read',
  'asset.condition.history.read',
  'asset.condition.append',
  'asset.stock.projection.reconcile',
  // FR-006/US-59.3: asset-scoped maintenance chain read and the completion
  // correction route (not in the spec's API table). FR-002: accounting-policy
  // version publish (method vocabulary undecided, LB-07-FINANCE). No grant
  // source: each is refused until OWNER-GRANT-001 declares who holds it.
  'asset.maintenance.read',
  'asset.maintenance.completion.correct',
  'asset.accounting.policy.publish',
] as const;

export type AssetStockCapability = (typeof ASSET_STOCK_CAPABILITIES)[number];
