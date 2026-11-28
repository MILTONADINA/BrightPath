/**
 * Display labels for exit custody work item kinds (feature-16 FR-008). Kept
 * apart from ExitItemRow.tsx so that file exports only components (React Fast
 * Refresh).
 */
export const ITEM_KIND_LABELS: Record<string, string> = {
  asset_return: 'Return of school property',
  handover: 'Work handover',
  retention: 'Record retention',
  payslip_access: 'Payslip access kept available',
  disputed_debt: 'Disputed amount (recorded only; never holds pay)',
  missing_asset: 'Missing property (recorded only; never holds pay)',
};
