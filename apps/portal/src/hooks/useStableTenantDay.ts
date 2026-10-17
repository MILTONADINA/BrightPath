import { useRef } from "react";
import { tenantToday } from "@/lib/date/tenant-day";

/**
 * The tenant's working day, resolved ONCE per mount and then held.
 *
 * INV-TIME-003. `tenantToday(tz)` reads the wall clock on every call, so
 * `const day = searchParams.get("date") || tenantToday(tz)` in a component body
 * re-resolves on EVERY render. When that one binding is both the loader key and
 * the saver's day — as on Mark Attendance — a midnight rollover mid-edit
 * silently rewrites the register: the query key flips to D+1, the day-D session
 * disappears from the cache, the "seed the roster" effect sees no existing
 * entries and marks every student present, and Save then writes that all-present
 * roster back (into day D via the retained session id, or as a fresh D+1
 * session). The teacher watches their marks vanish and has no way to know.
 *
 * A day the user opened is the day they are marking, so it must not move under
 * them. Callers that are still resolving tenant configuration pass `ready=false`:
 * that prevents the default/fallback timezone from being pinned before the
 * authoritative zone arrives. Once resolved, neither clock rollover nor a
 * later rerender can change it. An explicit `?date=` always wins immediately.
 */
export function useStableTenantDay(
  timezone: string | undefined,
  override?: string | null,
  ready = true,
): string | undefined {
  const pinned = useRef<string | undefined>(undefined);
  if (override) return override;
  if (!ready) return undefined;
  pinned.current ??= tenantToday(timezone);
  return pinned.current;
}
