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
] as const;

export type AssetStockCapability = (typeof ASSET_STOCK_CAPABILITIES)[number];
