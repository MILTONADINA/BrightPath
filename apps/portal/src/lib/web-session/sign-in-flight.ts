import type { BffLoginResult, BffRefreshOutcome } from "./bff-session-types";

const ignore = (): void => undefined;

/**
 * The sign-ins of one BFF session client (feature 42 FR-012/FR-018, feature 21 FR-019).
 *
 * - `generation()` counts the sign-ins that REPLACED the session (the server answered with the new session; the
 *   client calls `replaced()` at that moment, before any listener hears of it). A request first sent under an older
 *   generation belongs to a session a later sign-in replaced, so its terminal 401 is not a revocation of the new one
 *   (lib/auth/terminal-unauthorized-handler.ts). A sign-in that fails replaces nothing and does not count: the
 *   revocation of the session still held must be purged at once.
 * - While a sign-in is in flight nobody can tell yet which of the two it is, so callers wait: `settled()`.
 * - While a sign-in is in flight, a refresh would rotate the very handle that sign-in replaces, and its refusal would
 *   fence the sign-in. `sharedRefresh()` gives such a refresh the sign-in's outcome when it replaced the session (the
 *   invitation rebind: staging run 5, run-173717), and the real refresh when it did not.
 */
export class SignInFlight {
  #replaced = 0;
  #current: Promise<BffLoginResult> | null = null;

  readonly generation = (): number => this.#replaced;

  /**
   * Counts a sign-in the server has just answered with the new session, and returns its argument. The client calls
   * this BEFORE it publishes the new principal: a request the new session sends from a sign-in listener must
   * already carry the new generation, or its own revocation would be taken for the replaced session's answer.
   */
  replaced<T>(value: T): T {
    this.#replaced += 1;
    return value;
  }

  /** Keeps a sign-in as the one in flight until it settles. */
  track(run: Promise<BffLoginResult>): Promise<BffLoginResult> {
    const tracked = run.finally(() => {
      if (this.#current === tracked) this.#current = null;
    });
    this.#current = tracked;
    return tracked;
  }

  /** Resolves once no sign-in is in flight, including one that starts during the wait; never rejects. */
  async settled(): Promise<void> {
    while (this.#current) await this.#current.then(ignore, ignore);
  }

  /**
   * As `settled()`, but stops as soon as `stop()` holds, checked before each wait. A refresh waiting here is awaited
   * by a sign-out, and a sign-in started under that sign-out awaits it in turn: `stop` (a sign-out or fence began)
   * breaks that cycle. A sign-in already in flight while no sign-out is running never waits for a refresh.
   */
  async settledUnless(stop: () => boolean): Promise<void> {
    while (this.#current && !stop()) await this.#current.then(ignore, ignore);
  }

  /**
   * The outcome a refresh shares while a sign-in is in flight, or null when none is.
   *
   * - The sign-in replaced the session: `refreshed` only when it is by the principal the session held (`holderSubject`,
   *   its ADR-007 §7 subject reference), because the transport then replays the refused request on the new cookie;
   *   otherwise `reauth_required`.
   * - The sign-in failed or rejected: the session is still the one that was refused, so `realRefresh` runs (no
   *   sign-in is in flight by then) and a revoked session is fenced and purged as it would be with no sign-in at all.
   *
   * `holderSubject` is the holder when the refresh was asked for, not the principal each refused request was sent as; a
   * request first sent by an earlier principal is not told apart here (nor by a refresh with no sign-in in flight).
   */
  sharedRefresh(
    holderSubject: string | null,
    realRefresh: () => Promise<BffRefreshOutcome>,
  ): Promise<BffRefreshOutcome> | null {
    const flight = this.#current;
    if (!flight) return null;
    return flight.then((result) => {
      if (!result.ok) return realRefresh();
      const subject = result.principal ? result.principal.subjectReference : result.subjectReference;
      return holderSubject !== null && subject === holderSubject ? "refreshed" : "reauth_required";
    }, realRefresh);
  }
}
