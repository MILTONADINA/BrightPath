import { PrismaService } from '../prisma/prisma.service';
import {
  boundedCursorLimit,
  emptyCursorPage,
} from '../common/cursor-list-page.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

type LogRow = {
  id: string;
  rule_id: string | null;
  student_id: string | null;
  sent_at: Date | null;
  channel: string | null;
  status: string | null;
};

export function feeReminderLogDto(r: LogRow) {
  return {
    id: r.id,
    rule_id: r.rule_id,
    student_id: r.student_id,
    sent_at: r.sent_at,
    channel: r.channel,
    status: r.status ?? 'pending',
    error: undefined,
  };
}

function logWhere(tenantId: string, ruleId?: string) {
  return { tenant_id: tenantId, ...(ruleId ? { rule_id: ruleId } : {}) };
}

/** Bounded array of the newest logs; INV-TRUTH-004 callers must use the page. */
export async function feeReminderLogsBounded(
  prisma: PrismaService,
  tenantId: string,
  ruleId: string | undefined,
  limit: number | undefined,
) {
  const rows = await prisma.fee_reminder_logs.findMany({
    where: logWhere(tenantId, ruleId),
    take: boundedCursorLimit(limit),
    orderBy: { sent_at: 'desc' },
  });
  return rows.map(feeReminderLogDto);
}

/** Cursor page of fee-reminder logs (INV-TRUTH-022): limit+1 rows, count, keyset cursor. */
export async function feeReminderLogsPage(
  prisma: PrismaService,
  tenantId: string | null,
  query: { ruleId?: string; limit?: number; after?: string },
) {
  const limit = boundedCursorLimit(query.limit);
  if (!tenantId) return emptyCursorPage(limit);
  const where = logWhere(tenantId, query.ruleId);
  const rows = await prisma.fee_reminder_logs.findMany({
    where,
    ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    take: limit + 1,
    orderBy: [{ sent_at: 'desc' }, { id: 'desc' }],
  });
  const total = await prisma.fee_reminder_logs.count({ where });
  const page = toCursorPage(rows, limit, total);
  return { ...page, data: page.data.map(feeReminderLogDto) };
}
