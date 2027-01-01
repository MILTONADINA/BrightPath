/** The records one receipt rests on, or the refusal that says why not. */
import type { Prisma } from '@prisma/client';
import { PLATFORM_MIN_COHORT } from '../alumni-metric-definition.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { grantedMembers } from '../governed-evidence/evidence-guard';
import { refused } from './act-guard.helper';
import {
  FIELD_OF,
  RECEIPT_AUDIENCE,
  governingDefinition,
  receiptMembers,
  type ReceiptFamily,
} from './receipt-data.helper';

export async function entryRecords(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  { family, definition_id }: { family: ReceiptFamily; definition_id: string },
) {
  const definition = await governingDefinition(tx, ctx, definition_id);
  if (!definition?.purpose) {
    refused(
      'ALUMNI.EVIDENCE.DEFINITION_REQUIRED',
      'Choose an active measure whose purpose alumni can consent to.',
    );
  }
  const { purpose } = definition;
  const members = await receiptMembers(tx, ctx, family, purpose);
  // The records must hold enough consenting people to say anything at all.
  const now = new Date();
  const consented =
    members &&
    grantedMembers(
      {
        snapshotAt: now,
        policy: { purpose, audience: RECEIPT_AUDIENCE },
      } as Parameters<typeof grantedMembers>[0],
      members,
      FIELD_OF[family],
      now,
    );
  const floor = Math.max(definition.min_cohort ?? 0, PLATFORM_MIN_COHORT);
  if (!members || !consented || consented.length < floor) {
    refused(
      'ALUMNI.COHORT.TOO_SMALL',
      'The records do not hold enough consenting people for this measure.',
    );
  }
  return { definition, members };
}
