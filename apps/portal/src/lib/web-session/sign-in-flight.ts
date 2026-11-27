import type { BffLoginResult, BffRefreshOutcome } from "./bff-session-types";

/**
 * The sign-ins of one BFF session client (feature 42 FR-012/FR-018, feature 21 FR-019).
 *
 * - `generation()` counts sign-ins from the moment they START: a request sent under an older generation belongs to a
 *   session that sign-in replaces, so its terminal 401 is not a revocation of the new one
 *   (lib/auth/terminal-unauthorized-handler.ts).
 * - While a sign-in is in flight, a refresh would rotate the very handle that sign-in replaces, and its refusal would
 *   fence the sign-in. `sharedRefresh()` gives such a refresh the sign-in's own outcome instead (the invitation
 *   rebind: staging run 5, run-173717).
 */
export class SignInFlight {
  #started = 0;
  #current: Promise<BffLoginResult> | null = null;

  readonly generation = (): number => this.#started;

  /** Counts a sign-in from its start and keeps it as the one in flight until it settles. */
  track(run: Promise<BffLoginResult>): Promise<BffLoginResult> {
    this.#started += 1;
    const tracked = run.finally(() => {
      if (this.#current === tracked) this.#current = null;
    });
    this.#current = tracked;
    return tracked;
  }

  /**
   * The outcome a refresh shares while a sign-in is in flight, or null when none is. Only a sign-in by the principal
   * the session held (`holderId`) counts as refreshed: the transport replays the refused request on the new cookie,
   * and a request of one person must never be replayed as another.
   */
  sharedRefresh(holderId: string | null): Promise<BffRefreshOutcome> | null {
    return (
      this.#current?.then((result) =>
        result.ok && holderId !== null && result.principal.userId === holderId ? "refreshed" : "reauth_required",
      ) ?? null
    );
  }
}
