/**
 * Step-up freshness (BP-SESSION-ELEVATE-001, BP-IDENTITY-MFA-001). Read only
 * from the provider's signed amr claim of the current access token, so a
 * BrightPath-side flag can never mark a session elevated. An authority-changing
 * operation needs BOTH a password event and a TOTP event within the window.
 */
export const ELEVATION_WINDOW_SECONDS = 15 * 60;
export const ELEVATION_CLOCK_SKEW_SECONDS = 30;

interface AmrEntry {
  method: string;
  timestamp: number;
}

function amrEntries(amr: unknown): AmrEntry[] {
  if (!Array.isArray(amr)) return [];
  return amr.flatMap((entry): AmrEntry[] => {
    const e = entry as Partial<AmrEntry> | null;
    return e &&
      typeof e === 'object' &&
      typeof e.method === 'string' &&
      Number.isSafeInteger(e.timestamp)
      ? [{ method: e.method, timestamp: e.timestamp as number }]
      : [];
  });
}

/** The newest event of one method, or null when the method never occurred. */
function latest(entries: AmrEntry[], method: string): number | null {
  const times = entries
    .filter((e) => e.method === method)
    .map((e) => e.timestamp);
  return times.length === 0 ? null : Math.max(...times);
}

function fresh(timestampSeconds: number | null, nowSeconds: number): boolean {
  if (timestampSeconds === null) return false;
  const age = nowSeconds - timestampSeconds;
  return (
    age <= ELEVATION_WINDOW_SECONDS && age >= -ELEVATION_CLOCK_SKEW_SECONDS
  );
}

/** True only while a password and a TOTP event are both within 15 minutes. */
export function hasFreshElevation(
  amr: unknown,
  nowMs: number = Date.now(),
): boolean {
  const entries = amrEntries(amr);
  const nowSeconds = Math.floor(nowMs / 1000);
  return (
    fresh(latest(entries, 'password'), nowSeconds) &&
    fresh(latest(entries, 'totp'), nowSeconds)
  );
}
