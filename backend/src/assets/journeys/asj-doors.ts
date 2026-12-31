import type { AssetJourneyCapability } from '../../common/capabilities/asset-stock-journeys.capabilities';

/**
 * What admits each journey operation (feature 58; PROVISIONAL, default 21 of the
 * 2026-12-31 cloud defaults). `RECIPIENT` needs no capability: the handler
 * accepts only the recipient named on the handover. An operation with no entry
 * (every legacy writer, the advisory job and `asset.alert.list`) stays refused.
 */
export const ASSET_JOURNEY_DOORS: Readonly<
  Record<string, AssetJourneyCapability | 'RECIPIENT'>
> = Object.freeze({
  'procurement.commitment.record': 'procurement.commitment.record',
  'asset.receipt.record': 'asset.receipt.record',
  'asset.reservation.create': 'asset.assignment.reserve',
  'asset.handover.create': 'asset.handover.create',
  'asset.handover.acknowledge': 'RECIPIENT',
  'asset.assignment.transition': 'asset.assignment.transition',
  'maintenance.fault.report': 'maintenance.fault.report',
  'maintenance.workorder.issue': 'maintenance.workorder.issue',
  'maintenance.acceptance.record': 'maintenance.inspection.accept',
  'asset.disposal.request': 'asset.disposal.request',
  'asset.disposal.approve': 'asset.disposal.approve',
  'asset.disposal.complete': 'asset.disposal.request',
  'asset.disposal.reverse': 'asset.disposal.reverse',
  'asset.disposal.correct': 'asset.disposal.correct',
  'asset.report.register': 'asset.report.view',
  'asset.report.valuation': 'asset.report.view',
  'asset.report.maintenance': 'asset.report.view',
  'asset.report.missing': 'asset.report.view',
  'asset.report.custody': 'asset.report.view',
  'asset.report.stock': 'asset.report.view',
  'asset.class.activate': 'asset.class.activate',
  'asset.scan.intents': 'asset.scan.capture',
  'asset.advisory.list': 'asset.advisory.view',
});
