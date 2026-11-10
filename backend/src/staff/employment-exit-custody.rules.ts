import { UnprocessableEntityException } from '@nestjs/common';

/**
 * Exit custody work items (feature-16 FR-008). Each is a separate, resumable item.
 * Disputed debt and missing asset are records only: no kind here holds wages (FR-019).
 */
export const EXIT_CUSTODY_ITEM_KINDS = [
  'asset_return',
  'handover',
  'retention',
  'payslip_access',
  'disputed_debt',
  'missing_asset',
] as const;
export type ExitCustodyItemKind = (typeof EXIT_CUSTODY_ITEM_KINDS)[number];

/** Effect of opening any custody item. Every kind is record-only (FR-019). */
export function custodyItemEffect(_kind: ExitCustodyItemKind): {
  recordOnly: true;
  wageHold: false;
  payrollWrite: false;
} {
  return { recordOnly: true, wageHold: false, payrollWrite: false };
}

/**
 * An exit is effective on its UTC effective date. Custody work items can be opened
 * only once the exit has taken effect; a future exit does not yet open them.
 */
export function isExitEffective(effectiveDate: Date, now: Date): boolean {
  return effectiveDate.getTime() <= now.getTime();
}

export function assertExitEffective(effectiveDate: Date, now: Date): void {
  if (!isExitEffective(effectiveDate, now)) {
    throw new UnprocessableEntityException({
      code: 'EXIT_NOT_EFFECTIVE',
      message: 'Custody work items open only once the exit is effective',
    });
  }
}
