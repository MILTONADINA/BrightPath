import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Read-only and marker statements over `rate_limit` for the sign-in budgets
 * (INV-SEC-123). No new table and no migration: a counter window is
 * (identifier, window_start); a marker is one row at window_start 0 whose
 * `expires_at` is its absolute expiry, exactly like the `:blocked` rows the
 * increment statement writes, so the existing expiry reaper removes both.
 */

/** Count of one fixed window; 0 when the row is absent or expired. */
export async function peekRateLimit(
  prisma: PrismaService,
  identifier: string,
  windowStart: number,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    SELECT count FROM public.rate_limit
    WHERE identifier = ${identifier}
      AND window_start = ${windowStart}
      AND expires_at > clock_timestamp()
  `);
  return Number(rows[0]?.count ?? 0);
}

/** Writes (or refreshes) an absolute-expiry marker row. */
export async function setRateLimitMarker(
  prisma: PrismaService,
  identifier: string,
  ttlMs: number,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO public.rate_limit (identifier, window_start, count, expires_at)
    VALUES (${identifier}, 0, 1,
            clock_timestamp() + (${ttlMs}::bigint * interval '1 millisecond'))
    ON CONFLICT (identifier, window_start)
    DO UPDATE SET count = 1, expires_at = EXCLUDED.expires_at
  `);
}

/** True while an absolute-expiry marker row is live. */
export async function hasRateLimitMarker(
  prisma: PrismaService,
  identifier: string,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ live: number }>>(Prisma.sql`
    SELECT 1 AS live FROM public.rate_limit
    WHERE identifier = ${identifier}
      AND window_start = 0
      AND expires_at > clock_timestamp()
    LIMIT 1
  `);
  return rows.length > 0;
}

/** Zeroes the given windows of one counter (an explicit, audited lift). */
export async function clearRateLimitWindows(
  prisma: PrismaService,
  identifier: string,
  windowStarts: readonly number[],
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE public.rate_limit SET count = 0
    WHERE identifier = ${identifier}
      AND window_start IN (${Prisma.join([...windowStarts])})
  `);
}
