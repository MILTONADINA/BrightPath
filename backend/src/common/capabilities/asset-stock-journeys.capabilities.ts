/**
 * Feature 58 (BPB-ASSET-STOCK-JOURNEYS) stage capabilities.
 *
 * Each stage of a journey is its own capability. Holding one never grants
 * another, and a role label or rank grants none of them. These are working
 * labels until the ADR-007 catalogue (LB-09) assigns catalogue operation ids.
 */
export const ASSET_JOURNEY_CAPABILITIES = [
  'procurement.commitment.record',
  'asset.receipt.record',
  'asset.assignment.reserve',
  'asset.assignment.approve',
  'asset.handover.create',
  'asset.assignment.transition',
  'maintenance.fault.report',
  'maintenance.workorder.issue',
  'maintenance.inspection.accept',
  'asset.disposal.request',
  'asset.disposal.review',
  'asset.disposal.approve',
  'asset.disposal.reverse',
  'asset.disposal.correct',
  'asset.report.view',
  // FR-010: identity columns (holder name, email, phone, staff number) are a
  // separate capability; holding asset.report.view never grants them.
  'asset.report.identity.view',
  'asset.class.activate',
  'asset.scan.capture',
  'asset.advisory.view',
] as const;

export type AssetJourneyCapability =
  (typeof ASSET_JOURNEY_CAPABILITIES)[number];

export function isAssetJourneyCapability(
  value: string,
): value is AssetJourneyCapability {
  return (ASSET_JOURNEY_CAPABILITIES as readonly string[]).includes(value);
}
