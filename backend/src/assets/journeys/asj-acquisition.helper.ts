import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 acquisition policy (FR-001, FR-002, FR-009). Pure functions only.
 *
 * Acquisition is staged; each stage is its own record, capability, version
 * and audit event. No stage supplies or implies payment settlement, and no
 * stage implies a later one.
 */
export const ACQUISITION_STAGES = [
  'REQUEST',
  'APPROVAL',
  'COMMITMENT',
  'RECEIPT',
  'IDENTITY',
  'AVAILABLE_CUSTODY',
  'ASSIGNMENT',
] as const;
export type AcquisitionStage = (typeof ACQUISITION_STAGES)[number];

/** The capability each stage needs; one never grants another. */
export const ACQUISITION_STAGE_CAPABILITY: Readonly<
  Record<AcquisitionStage, string>
> = Object.freeze({
  REQUEST: 'procurement.requisition.create',
  APPROVAL: 'procurement.requisition.approve',
  COMMITMENT: 'procurement.commitment.record',
  RECEIPT: 'asset.receipt.record',
  IDENTITY: 'asset.identity.assign',
  AVAILABLE_CUSTODY: 'asset.custody.release',
  ASSIGNMENT: 'asset.assignment.reserve',
});

/** Stage n may be recorded only when stage n-1 is recorded. */
export function assertStageOrder(
  next: AcquisitionStage,
  recorded: ReadonlySet<AcquisitionStage>,
): void {
  const index = ACQUISITION_STAGES.indexOf(next);
  if (index > 0 && !recorded.has(ACQUISITION_STAGES[index - 1])) {
    throw new DomainException(
      ErrorCode.ASSET_APPROVAL_MISSING,
      `Stage ${next} needs ${ACQUISITION_STAGES[index - 1]} first.`,
    );
  }
}

/** Fields no acquisition stage may write (payment is a separate feature). */
export const PAYMENT_FIELDS = Object.freeze([
  'payment_status',
  'paid_at',
  'settlement_id',
]);

export interface RequisitionApproval {
  status: string | null;
  requested_by: string | null;
  approved_by: string | null;
}

/**
 * A commitment needs an approved requisition whose approver differs from the
 * requester. The approval threshold is school policy (LB-07) not supplied
 * yet, so the conservative product-safety default applies to every amount.
 */
export function assertCommitmentApproval(req: RequisitionApproval): string {
  if (req.status !== 'approved' || !req.approved_by) {
    throw new DomainException(
      ErrorCode.ASSET_APPROVAL_MISSING,
      'The requisition has no recorded approval.',
    );
  }
  if (req.requested_by && req.requested_by === req.approved_by) {
    throw new DomainException(
      ErrorCode.ASSET_SEPARATION_OF_DUTIES,
      'The requester cannot approve their own requisition.',
    );
  }
  return req.approved_by;
}

export type ReceiptLineKind = 'ACCEPTED' | 'REFUSED' | 'ACCEPTED_EXCESS';
export type ExcessPolicy = 'REFUSE' | 'ACCEPT_EXCESS';

export interface ReceiptLinePlan {
  kind: ReceiptLineKind;
  quantity: Prisma.Decimal;
  reason: string | null;
}

/**
 * Splits a delivery into exact accepted, refused and excess lines. Quantity
 * already accepted on earlier receipts counts against the commitment; the
 * excess never alters the commitment.
 */
export function planReceiptLines(input: {
  committed: Prisma.Decimal;
  previouslyAccepted: Prisma.Decimal;
  delivered: Prisma.Decimal;
  refused: Prisma.Decimal;
  refusalReason?: string | null;
  excessPolicy: ExcessPolicy;
  excessReason?: string | null;
}): ReceiptLinePlan[] {
  const { committed, previouslyAccepted, delivered, refused } = input;
  if (delivered.lte(0) || refused.lt(0) || refused.gt(delivered)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Delivered and refused quantities are inconsistent.',
    );
  }
  const lines: ReceiptLinePlan[] = [];
  if (refused.gt(0)) {
    lines.push({
      kind: 'REFUSED',
      quantity: refused,
      reason: input.refusalReason ?? 'REFUSED_AT_INSPECTION',
    });
  }
  const inspectedOk = delivered.minus(refused);
  const open = Prisma.Decimal.max(committed.minus(previouslyAccepted), 0);
  const accepted = Prisma.Decimal.min(inspectedOk, open);
  const excess = inspectedOk.minus(accepted);
  if (accepted.gt(0)) {
    lines.push({ kind: 'ACCEPTED', quantity: accepted, reason: null });
  }
  if (excess.gt(0)) {
    const kind =
      input.excessPolicy === 'ACCEPT_EXCESS' ? 'ACCEPTED_EXCESS' : 'REFUSED';
    if (kind === 'ACCEPTED_EXCESS' && !input.excessReason) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'Accepting an excess delivery needs a reason.',
      );
    }
    lines.push({
      kind,
      quantity: excess,
      reason: input.excessReason ?? 'EXCESS_OVER_COMMITMENT',
    });
  }
  return lines;
}

export function assertUnitMatches(expected: string, given: string): void {
  if (expected.trim().toLowerCase() !== given.trim().toLowerCase()) {
    throw new DomainException(
      ErrorCode.ASSET_UNIT_MISMATCH,
      'The delivered unit differs from the committed unit.',
    );
  }
}

/**
 * API_DESIGN_SPEC:38: the key is bound to actor/scope. A recorded delivery note
 * is replayed or compared only for the actor who recorded it; another actor
 * gets the intent conflict, which names no receipt and no quantity.
 */
export function assertDuplicateNoteActor(
  existing: { recorded_by: string } | null,
  actorId: string,
): void {
  if (existing && existing.recorded_by !== actorId) {
    throw new DomainException(
      ErrorCode.ASSET_INTENT_CONFLICT,
      'This intent id was already used with a different request.',
    );
  }
}

/**
 * Same delivery reference: an identical request returns the first receipt;
 * a different request is a conflict naming the first receipt, never merged.
 */
export function resolveDuplicateDelivery(
  existing: { id: string; request_digest: string } | null,
  digest: string,
): { replayOf: string } | null {
  if (!existing) return null;
  if (existing.request_digest === digest) return { replayOf: existing.id };
  throw new DomainException(
    ErrorCode.ASSET_RECEIPT_CONFLICT,
    'This delivery reference was already received with different quantities.',
    { firstReceiptId: existing.id },
  );
}

export interface ThresholdItem {
  id: string;
  organization_id: string;
  current_quantity: Prisma.Decimal;
  min_stock_level: Prisma.Decimal | null;
  unit: string;
  updated_at: Date;
}

/**
 * A threshold crossing yields only an advisory keyed by the item's source
 * version, so re-running the job over the same projection is a no-op. It
 * never orders, pays or claims replenishment.
 */
export function advisoryFor(item: ThresholdItem): {
  itemId: string;
  organizationId: string;
  threshold: Prisma.Decimal;
  observed: Prisma.Decimal;
  unit: string;
  sourceVersion: string;
} | null {
  if (item.min_stock_level === null) return null;
  if (item.current_quantity.gt(item.min_stock_level)) return null;
  return {
    itemId: item.id,
    organizationId: item.organization_id,
    threshold: item.min_stock_level,
    observed: item.current_quantity,
    unit: item.unit,
    sourceVersion: `${item.updated_at.toISOString()}|${item.current_quantity.toString()}`,
  };
}
