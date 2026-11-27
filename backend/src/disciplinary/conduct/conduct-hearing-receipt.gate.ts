import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../../common/materialization-limit.helper';
import {
  assertHearingBinding,
  type HearingPartyRole,
  type HearingReceiptFact,
  type HearingReceiptKind,
} from './conduct-hearing-binding.policy';
import { runConductGate } from './conduct-intake.helper';

const RECEIPT_KINDS: readonly HearingReceiptKind[] = [
  'notice_delivered',
  'accommodation_required',
  'accommodation_provided',
  'participant_present',
  'absence_recorded',
];
const PARTY_ROLES: readonly HearingPartyRole[] = [
  'learner',
  'advocate',
  'guardian',
];

function toReceiptKind(value: string): HearingReceiptKind {
  const found = RECEIPT_KINDS.find((kind) => kind === value);
  if (!found) throw new BadRequestException('Unknown hearing receipt kind');
  return found;
}

function toPartyRole(value: string | null): HearingPartyRole | null {
  if (value === null) return null;
  const found = PARTY_ROLES.find((role) => role === value);
  if (!found) throw new BadRequestException('Unknown hearing party role');
  return found;
}

const RECEIPT_PAGE_SIZE = 100;

interface ReceiptRow {
  receipt_kind: string;
  party_role: string | null;
  accessible: boolean;
  delivered_on: Date | null;
}

/** A DATE column read back from Prisma as a school-local YYYY-MM-DD string. */
function dayOf(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * FR-006: load the hearing's recorded receipts (tenant and hearing predicated)
 * and refuse finalization unless they bind the fair process to the hearing
 * date. Throws a 422 carrying only the gate code.
 */
export async function assertHearingReceiptsBind(
  prisma: PrismaService,
  tenantId: string,
  hearingId: string,
  hearingDate: Date,
): Promise<void> {
  const rows: ReceiptRow[] = [];
  for (;;) {
    const page = await prisma.conduct_hearing_receipts.findMany({
      where: { tenant_id: tenantId, hearing_id: hearingId },
      select: {
        receipt_kind: true,
        party_role: true,
        accessible: true,
        delivered_on: true,
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      skip: rows.length,
      take: RECEIPT_PAGE_SIZE,
    });
    assertMaterializationWithinLimit(
      rows.length,
      page.length,
      'conduct hearing receipt read',
    );
    rows.push(...page);
    if (page.length < RECEIPT_PAGE_SIZE) break;
  }
  const facts: HearingReceiptFact[] = rows.map((row) => ({
    receiptKind: toReceiptKind(row.receipt_kind),
    partyRole: toPartyRole(row.party_role),
    accessible: row.accessible,
    deliveredOn: row.delivered_on ? dayOf(row.delivered_on) : null,
  }));
  runConductGate(() => assertHearingBinding(dayOf(hearingDate), facts));
}

export { toReceiptKind, toPartyRole };
