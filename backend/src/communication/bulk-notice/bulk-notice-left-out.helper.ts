import { UnprocessableEntityException } from '@nestjs/common';
import type { Prisma, bulk_notices } from '@prisma/client';
import {
  resolveBulkNoticeLinks,
  type BulkNoticeLink,
} from './bulk-notice-audience.helper';
import {
  LEFT_OUT_REASONS,
  dropWithheldGuardians,
  type LeftOutReason,
} from './bulk-notice-consent.helper';
import type {
  BulkNoticeDto,
  BulkNoticeLeftOutDto,
} from './dto/bulk-notice.dto';

/** Below this many left out only the receiving total is told (FR-030, PROVISIONAL). */
export const LEFT_OUT_BREAKDOWN_MIN = 5;

/** Counts only: no account travels with a reason. */
export function summarizeLeftOut(
  leftOut: ReadonlyMap<string, LeftOutReason>,
  willReceive: number,
): BulkNoticeLeftOutDto {
  const reasons = [...leftOut.values()];
  const total = reasons.length;
  if (total < LEFT_OUT_BREAKDOWN_MIN) {
    return { will_receive: willReceive, total: null, by_reason: null };
  }
  return {
    will_receive: willReceive,
    total,
    by_reason: LEFT_OUT_REASONS.map((reason) => ({
      reason,
      count: reasons.filter((r) => r === reason).length,
    })).filter((entry) => entry.count > 0),
  };
}

/**
 * Undefined, never zero, for a class that has outgrown what one notice may
 * address: approval refuses it, and the rest of the queue still reads.
 */
async function countLeftOut(
  tx: Prisma.TransactionClient,
  tenantId: string,
  row: bulk_notices,
  at: Date,
): Promise<BulkNoticeLeftOutDto | undefined> {
  let links: BulkNoticeLink[];
  try {
    links = await resolveBulkNoticeLinks(
      tx,
      tenantId,
      row.organization_id,
      row.class_id,
    );
  } catch (error) {
    if (error instanceof UnprocessableEntityException) return undefined;
    throw error;
  }
  const { recipients, leftOut } = await dropWithheldGuardians(
    tx,
    tenantId,
    row.requested_by,
    links,
    at,
  );
  return summarizeLeftOut(leftOut, recipients.length);
}

/**
 * features/feature-09 FR-030: for each pending notice another person drafted,
 * who would receive it and be left out if it were approved now. The drafting
 * estimate is replaced, or the hidden left-out number could be subtracted from
 * it. A failed read throws.
 */
export async function withLeftOutPreview(
  tx: Prisma.TransactionClient,
  tenantId: string,
  rows: readonly bulk_notices[],
  views: readonly BulkNoticeDto[],
): Promise<BulkNoticeDto[]> {
  const at = new Date();
  const known = new Map<string, BulkNoticeLeftOutDto>();
  const out: BulkNoticeDto[] = [];
  for (const [index, view] of views.entries()) {
    const row = rows[index];
    if (view.requested_by_me || row.status !== 'pending') {
      out.push(view);
      continue;
    }
    const key = `${row.organization_id}:${row.class_id}:${row.requested_by}`;
    let summary = known.get(key);
    if (!summary) {
      summary = await countLeftOut(tx, tenantId, row, at);
      if (summary) known.set(key, summary);
    }
    out.push(
      summary
        ? { ...view, estimated_count: summary.will_receive, left_out: summary }
        : view,
    );
  }
  return out;
}
