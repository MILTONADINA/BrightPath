import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const DAY_SECONDS = 24 * 60 * 60;
type CommDailySlotClient = Pick<PrismaService, '$queryRaw'>;

/**
 * Atomically claim an exact number of UTC-day communication slots.
 *
 * The conditional ON CONFLICT update is the concurrency control: once the row
 * reaches `limit`, competing requests update zero rows and RETURNING is empty.
 * Merely counting already-written messages would be a check-then-send race
 * across Render instances and could exceed a paid channel cap.
 */
export async function claimCommDailySlot(
  prisma: CommDailySlotClient,
  args: {
    tenantId: string;
    userId: string;
    channel: string;
    limit: number;
    /** Number of effects to claim. Defaults to one for single-message callers. */
    slotCount?: number;
    nowMs?: number;
  },
): Promise<boolean> {
  const slotCount = args.slotCount ?? 1;
  if (
    args.limit <= 0 ||
    !Number.isSafeInteger(slotCount) ||
    slotCount <= 0 ||
    slotCount > args.limit
  ) {
    return false;
  }

  const nowSec = Math.floor((args.nowMs ?? Date.now()) / 1000);
  const windowStart = Math.floor(nowSec / DAY_SECONDS);
  // Keep the bucket for one extra day so the shared rate-limit reaper can
  // remove it without racing requests near UTC midnight.
  const expiresAt = new Date((windowStart + 2) * DAY_SECONDS * 1000);
  const identifier = `comm:daily:${args.tenantId}:${args.userId}:${args.channel}`;

  const rows = await prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    INSERT INTO public.rate_limit (identifier, window_start, count, expires_at)
    VALUES (${identifier}, ${windowStart}, ${slotCount}, ${expiresAt})
    ON CONFLICT (identifier, window_start)
    DO UPDATE SET count = public.rate_limit.count + ${slotCount}
    WHERE public.rate_limit.count + ${slotCount} <= ${args.limit}
    RETURNING count
  `);
  return rows.length === 1;
}
