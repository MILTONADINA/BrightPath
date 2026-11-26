/**
 * INV-SEC-082: every refused password login finishes no earlier than one
 * floor measured from the start of the request on a monotonic clock. An
 * unknown address stops after one SELECT, while a registered address also
 * pays the login-attempt write and the provider's password verification
 * (a bcrypt check, typically 100+ ms); without the floor the latency gap
 * tells registered and unregistered addresses apart.
 *
 * Engineering value chosen above the expected lookup + attempt write +
 * provider password-grant latency; staging measurements recalibrate it.
 */
export const BFF_LOGIN_REFUSAL_FLOOR_MS = 1000;

export interface BffLoginTiming {
  /** Minimum refusal latency in milliseconds. */
  refusalFloorMs?: number;
  /** Monotonic clock in milliseconds; injectable for tests. */
  monotonicNow?: () => number;
  /** Timer; injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
}

export interface ResolvedBffLoginTiming {
  refusalFloorMs: number;
  monotonicNow: () => number;
  sleep: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function resolveLoginTiming(
  timing: BffLoginTiming = {},
): ResolvedBffLoginTiming | null {
  const refusalFloorMs = timing.refusalFloorMs ?? BFF_LOGIN_REFUSAL_FLOOR_MS;
  if (!Number.isSafeInteger(refusalFloorMs) || refusalFloorMs < 0) return null;
  return {
    refusalFloorMs,
    monotonicNow: timing.monotonicNow ?? (() => globalThis.performance.now()),
    sleep: timing.sleep ?? defaultSleep,
  };
}

/**
 * Wait out whatever remains of the floor. A timer may fire up to ~1 ms early
 * against the monotonic clock, so re-check; bounded so a clock that does not
 * advance can never spin.
 */
export async function padToLoginFloor(
  timing: ResolvedBffLoginTiming,
  startedAt: number,
): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const remaining =
      timing.refusalFloorMs - (timing.monotonicNow() - startedAt);
    if (remaining <= 0) return;
    await timing.sleep(Math.ceil(remaining));
  }
}
