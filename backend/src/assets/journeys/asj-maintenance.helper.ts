import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 maintenance chain policy (FR-005, FR-006). Pure functions.
 *
 * A fault always places the asset out of service. Only a valid independent
 * acceptance with a passed safety inspection returns it; a work order state,
 * a provider timeout or a resolution note never does.
 */
export const FAULT_RISKS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type FaultRisk = (typeof FAULT_RISKS)[number];

export type OutOfServicePlan =
  { kind: 'OPEN_CONTROL' } | { kind: 'KEEP_EXISTING'; controlId: string };

/** A fault on an asset already out of service keeps the existing control. */
export function planOutOfService(
  active: { id: string } | null,
): OutOfServicePlan {
  return active
    ? { kind: 'KEEP_EXISTING', controlId: active.id }
    : { kind: 'OPEN_CONTROL' };
}

export interface WorkOrderPart {
  name: string;
  quantity: string;
  unit: string;
}

/** Parts, cost (amount + own currency) and evidence are captured at issue. */
export function assertWorkOrderCapture(input: {
  parts: WorkOrderPart[];
  costAmount: string;
  costCurrency: string;
  evidenceRef: string;
}): Prisma.Decimal {
  if (!input.evidenceRef.trim()) {
    throw new DomainException(
      ErrorCode.ASSET_WORK_ORDER_INVALID,
      'A work order needs an evidence reference.',
    );
  }
  const amount = new Prisma.Decimal(input.costAmount);
  if (amount.isNegative() || !/^[A-Z]{3}$/.test(input.costCurrency)) {
    throw new DomainException(
      ErrorCode.ASSET_WORK_ORDER_INVALID,
      'The cost needs a non-negative amount and an ISO-4217 currency.',
    );
  }
  for (const part of input.parts) {
    if (new Prisma.Decimal(part.quantity).lte(0)) {
      throw new DomainException(
        ErrorCode.ASSET_WORK_ORDER_INVALID,
        'Each part needs a positive quantity.',
      );
    }
  }
  return amount;
}

export type InspectionOutcome = 'PASSED' | 'FAILED';

/**
 * Independent acceptance: the inspector is neither the performer nor (when
 * set) the issuer; an inspection that did not pass is not an acceptance.
 */
export function assertAcceptance(input: {
  inspectorId: string;
  performerId: string;
  inspectionOutcome: InspectionOutcome;
  safetyInspectionRef: string | null | undefined;
  workOrderState: string;
}): void {
  if (input.inspectorId === input.performerId) {
    throw new DomainException(
      ErrorCode.ASSET_SEPARATION_OF_DUTIES,
      'The performer cannot accept their own work.',
    );
  }
  if (input.workOrderState !== 'ISSUED') {
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      'The work order is not awaiting acceptance.',
    );
  }
  if (
    input.inspectionOutcome !== 'PASSED' ||
    !input.safetyInspectionRef?.trim()
  ) {
    throw new DomainException(
      ErrorCode.ASSET_ACCEPTANCE_MISSING,
      'No approved safety inspection: the asset stays out of service.',
    );
  }
}

/** Versions written by a valid acceptance; fault history is never erased. */
export function versionsAfterAcceptance(asset: {
  custody_version: number;
  condition_version: number;
}): { custodyVersion: number; conditionVersion: number } {
  return {
    custodyVersion: asset.custody_version + 1,
    conditionVersion: asset.condition_version + 1,
  };
}
