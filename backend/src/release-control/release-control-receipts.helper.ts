import type { PrismaService } from '../prisma/prisma.service';
import { projectReceipt } from './release-control.helper';
import type { ReleaseControlReceiptQueryDto } from './dto/release-control.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/** Redacted release-control receipts, keyset paginated (max 100 per page). */
export async function listReleaseReceipts(
  prisma: PrismaService,
  query: ReleaseControlReceiptQueryDto,
) {
  const limit = Math.min(query.limit ?? 25, 100);
  const rows = await prisma.release_admission_receipts.findMany({
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...callerCursorArgs(query.cursor),
    select: {
      id: true,
      intent_id: true,
      action: true,
      result: true,
      reasons: true,
      manifest_id: true,
      generation: true,
      request_digest: true,
      created_at: true,
    },
  });
  const page = rows.slice(0, limit);
  return {
    items: page.map(projectReceipt),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}
