import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface FeePolicyDrafter {
  created_by: string;
  updated_by: string;
}

/**
 * PUBLISH-AC-001 / LB-07: the approver must be a different person from whoever
 * created or last edited the draft. Draft-edit authority alone never publishes.
 */
export function assertSeparationOfDuties(
  actorId: string,
  draft: FeePolicyDrafter,
): void {
  if (actorId === draft.created_by || actorId === draft.updated_by) {
    throw new ForbiddenException(
      'A fee policy must be published by someone other than its drafter',
    );
  }
}

/** A type alias (not an interface) so it is assignable to Prisma's JSON input type. */
export type FeePolicyLine = {
  fee_structure_id: string;
  name: string;
  category: string;
  amount: string;
};

/** Freezes each fee's name, category and exact amount into the published version. */
export function snapshotFeeLines(
  fees: ReadonlyArray<{
    id: string;
    name: string;
    category: string;
    amount: Prisma.Decimal;
  }>,
): FeePolicyLine[] {
  return fees.map((fee) => ({
    fee_structure_id: fee.id,
    name: fee.name,
    category: fee.category,
    amount: fee.amount.toFixed(2),
  }));
}
