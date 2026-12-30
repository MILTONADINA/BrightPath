/**
 * Feature 42 typed BFF session client (FR-007, FR-018, US-42.3, US-42.6).
 *
 * - ADR-005 cookie + CSRF endpoints (bff-session-http.ts);
 * - single-flight refresh: concurrent callers share one request;
 * - a terminal fence (401/403/409), or an ambiguous refresh (lost response,
 *   5xx), ends in the generic `reauth_required` state and is never retried:
 *   a possibly consumed refresh is not replayed (FR-012/FR-013);
 * - logout / revocation / fence / principal change purge local private state
 *   (local-private-state.ts) before the next principal can render.
 */
import { createCoreSessionWire } from "./core-session-wire";
import { SessionPurge } from "./session-purge";
import { SignInFlight } from "./sign-in-flight";
import { clearCsrfProof, getCsrfProof, setCsrfProof } from "./csrf-proof";
import { sendRevocation } from "./session-revocation";
import { revokeStaleSignIn } from "./stale-sign-in";
import { readLogoutProbe, statusUnavailableState } from "./logout-probe";
import { boundedFetch } from "./bounded-fetch";
import { reconcileCeremonyRotation } from "./ceremony-rotation-helper";
import { newIntentId, parseSessionStatus, loginResultOf, parseSignedIn, unavailableReasonFor, type FetchLike, type ParsedSignedIn } from "./bff-session-http";
import type { BffLoginResult, BffRefreshOutcome, BffRevocationOutcome, BffSessionState } from "./bff-session-types";
import type { PurgeReason } from "./local-private-state";
import { bffSessionClientDeps, type BffSessionClientDeps } from "./bff-session-deps";

export type { BffSessionClientDeps } from "./bff-session-deps";

export class BffSessionClient {
  #state: BffSessionState = { kind: "unknown" };
  #listeners = new Set<() => void>();
  #refreshing: Promise<BffRefreshOutcome> | null = null;
  #checking: Promise<BffSessionState> | null = null;
  #ending: Promise<BffRevocationOutcome> | null = null;
  /** Bumped by local session ends and rotations; stale completions are discarded. */
  #epoch = 0;
  #ceremony = 0; // MFA rotations permanently invalidate earlier refresh completions.
  /** Bumped only by a fence or a sign-out: unlike #epoch, a sign-in that starts does not move it. */
  #ends = 0;
  #holder: { id: string | null; subject: string } | null = null; // account id + ADR-007 §7 subject reference
  readonly signIns = new SignInFlight(); // the one in flight, and how many replaced the session
  readonly #core;
  readonly #purge: SessionPurge;
  /** deps.fetch bounded by the API timeout: a hung session request ends as a lost response (bounded-fetch.ts). */
  readonly #fetch: FetchLike;

  constructor(private readonly deps: BffSessionClientDeps) {
    this.#fetch = boundedFetch(deps.fetch);
    this.#core = createCoreSessionWire(this.#fetch);
    this.#purge = new SessionPurge(deps.purge);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getState = (): BffSessionState => this.#state;
  /** The principal whose session this browser holds, kept while `unavailable`; null once fenced or signed out. */
  readonly holderId = (): string | null => this.#holder?.id ?? null;

  #set(next: BffSessionState): void {
    this.#state = next;
    for (const listener of this.#listeners) listener();
  }

  async #authenticated({ principal, subjectReference, csrfToken }: ParsedSignedIn, epoch: number): Promise<boolean> {
    const prior = this.#holder?.id ?? null;
    if (this.#holder !== null && this.#holder.subject !== subjectReference) {
      // A different subject reference on this browser: nothing of the prior principal survives.
      const pending = this.#purge.run("principal-changed", prior);
      clearCsrfProof();
      this.#set({ kind: "anonymous" });
      await pending;
    }
    if (epoch !== this.#epoch) return false;
    setCsrfProof(csrfToken);
    if (this.#ending) return false;
    this.#holder = { id: principal?.userId ?? null, subject: subjectReference };
    this.#set(principal ? { kind: "authenticated", principal } : { kind: "operations_not_enabled" });
    return true;
  }

  async #fence(reason: PurgeReason): Promise<void> {
    this.#epoch += 1;
    this.#ends += 1;
    clearCsrfProof();
    const prior = this.#holder?.id ?? null;
    this.#holder = null;
    const pending = this.#purge.run(reason, prior);
    this.#set(reason === "reauth" ? { kind: "reauth_required" } : { kind: "anonymous" });
    await pending;
  }

  async fenceFromDenial(): Promise<void> {
    if (this.#state.kind === "authenticated") await this.#fence("reauth");
  }

  async reconcileMfaVerification(revoked: boolean, csrfToken?: string): Promise<void> {
    if (revoked) return this.#fence("reauth");
    const epoch = ++this.#epoch;
    this.#ceremony += 1;
    this.#checking = null; this.#refreshing = null;
    await reconcileCeremonyRotation(csrfToken, () => this.status(), () => epoch === this.#epoch && !this.#ending);
  }
  async bootstrap(): Promise<BffSessionState> {
    if (this.deps.pendingLogout.get() && await this.logout() !== "revoked") return this.#state;
    return this.status();
  }
  status(): Promise<BffSessionState> {
    if (this.#state.kind === "reauth_required") return Promise.resolve(this.#state);
    if (this.#ending) return this.#ending.then(() => this.#state);
    if (this.deps.pendingLogout.get()) return this.logout().then(() => this.#state);
    if (this.#refreshing) return this.#refreshing.then(() => this.#state);
    if (this.#checking) return this.#checking;
    const run = this.#statusOnce().finally(() => { if (this.#checking === run) this.#checking = null; });
    this.#checking = run;
    return run;
  }
  async #statusOnce(): Promise<BffSessionState> {
    const epoch = this.#epoch;
    const result = await this.#core("status");
    if (epoch !== this.#epoch) return this.#state;
    if (result.status === 200) {
      const parsed = parseSessionStatus(result.body);
      if (parsed) {
        await this.#authenticated({ ...parsed, subjectReference: parsed.principal.subjectReference }, epoch);
        return this.#state;
      }
      await this.#fence("reauth");
      return this.#state;
    }
    const unavailable = statusUnavailableState(result);
    if (unavailable) {
      this.#set(unavailable);
      return this.#state;
    }
    if (result.status === 401) {
      clearCsrfProof();
      if (this.#state.kind === "authenticated") await this.#fence("reauth");
      else if (this.#state.kind !== "reauth_required") this.#set({ kind: "anonymous" });
      return this.#state;
    }
    await this.#fence("reauth");
    return this.#state;
  }

  login = (email: string, password: string): Promise<BffLoginResult> => this.signIns.track(this.#login(email, password));
  async #login(email: string, password: string): Promise<BffLoginResult> {
    // Never login over an in-flight end of session.
    if (this.#ending) await this.#ending.catch(() => undefined);
    // An unconfirmed earlier logout must be reconciled first, or it would revoke the new session.
    if (this.deps.pendingLogout.get() && await this.logout() !== "revoked") return { ok: false, reason: "offline" };
    await this.#purge.wait();
    // Cold start: the bootstrap status read names whose session this browser holds; wait so it is purged as a change.
    if (this.#checking) await this.#checking.catch(() => undefined);
    const epoch = ++this.#epoch, ends = this.#ends;
    const result = await this.#core("login", email, password);
    if (epoch !== this.#epoch) { // a sign-out that began meanwhile has the session this answer made revoked
      await revokeStaleSignIn({ result, ended: ends !== this.#ends || this.#ending !== null, ending: this.#ending, status: () => this.#core("status"), logout: () => this.logout() });
      return { ok: false, reason: "rejected" };
    }
    if (result.status === 200) {
      const parsed = parseSignedIn(result.body);
      if (!parsed) return { ok: false, reason: "rejected" };
      const committed = this.signIns.replaced(++this.#epoch);
      const accepted = await this.#authenticated(parsed, committed);
      return accepted ? loginResultOf(parsed) : { ok: false, reason: "rejected" };
    }
    if (result.status === 401 || result.status === 400) return { ok: false, reason: "invalid" };
    if (result.status === 429) return { ok: false, reason: result.busy ? "busy" : "throttled" };
    const unavailable = unavailableReasonFor(result.status);
    if (unavailable) return { ok: false, reason: unavailable };
    return { ok: false, reason: "rejected" };
  }

  /** Single-flight rotation; during a sign-in callers share its outcome if it replaces the handle, else refresh. */
  refresh(): Promise<BffRefreshOutcome> {
    if (this.#state.kind === "reauth_required") return Promise.resolve("reauth_required");
    // Never rotate under (or after an unconfirmed) sign-out: it would leave a live successor of the revoked cookie.
    const ending = this.#ending ?? (this.deps.pendingLogout.get() ? this.logout() : null);
    if (ending) return ending.then((outcome) => (outcome === "disabled" ? this.refresh() : "reauth_required"));
    const shared = this.signIns.sharedRefresh(this.#holder?.subject ?? null, () => this.refresh());
    if (shared) return shared;
    if (this.#refreshing) return this.#refreshing;
    const run = this.#refreshOnce().finally(() => {
      if (this.#refreshing === run) this.#refreshing = null;
    });
    this.#refreshing = run;
    return run;
  }
  async #refreshOnce(): Promise<BffRefreshOutcome> {
    const epoch = ++this.#epoch, ceremony = this.#ceremony;
    const ends = this.#ends;
    const generation = this.signIns.generation();
    const result = await this.#core("refresh");
    if (ceremony !== this.#ceremony) return "reauth_required";
    const parsed = result.status === 200 ? parseSignedIn(result.body) : null;
    // A stale answer: a 200 has already rotated the cookie, so it is weighed, never read as a revocation.
    if (epoch !== this.#epoch) return parsed ? this.#rotatedUnderSignIn(parsed, ends, generation, ceremony) : "reauth_required";
    if (result.status === 200) {
      if (parsed) return await this.#authenticated(parsed, ++this.#epoch) ? "refreshed" : "reauth_required";
    } else if (result.status === 429) {
      if (result.rotated) setCsrfProof(result.rotated.csrfToken); // busy status read: the cookie rotated (INV-SEC-197)
      return "throttled";
    } else if (result.status === 404 || result.status === 501) {
      this.#set({ kind: "unavailable", reason: "disabled" });
      return "unavailable";
    }
    // 401/403/409, a lost response (0), 5xx and a malformed 200 fence: the chain may be rotated or REAUTH_REQUIRED.
    await this.#fence("reauth");
    return "reauth_required";
  }
  /** A rotation answered after a sign-in started is no revocation: it stands once no sign-in is in flight, unless a sign-in, fence or sign-out ended it. */
  async #rotatedUnderSignIn(parsed: ParsedSignedIn, ends: number, generation: number, ceremony: number): Promise<BffRefreshOutcome> {
    const ended = (): boolean => this.#ending !== null || ends !== this.#ends;
    await this.signIns.settledUnless(ended);
    if (ceremony !== this.#ceremony) return "reauth_required";
    const replaced = generation !== this.signIns.generation();
    // A sign-out revokes the cookie this rotation set: it needs the rotation's proof, as #authenticated gives it.
    if (ended() && this.#ending && !replaced) setCsrfProof(parsed.csrfToken);
    if (ended()) return "reauth_required";
    if (replaced) return this.#replacedRotation();
    return await this.#authenticated(parsed, ++this.#epoch) ? "refreshed" : "reauth_required";
  }

  /** A sign-in replaced the session, but this rotation's cookie may have landed last: the holder keeps only its own. */
  async #replacedRotation(): Promise<BffRefreshOutcome> {
    const epoch = this.#epoch;
    const probe = await this.#core("status");
    if (epoch !== this.#epoch) return "reauth_required";
    const parsed = probe.status === 200 ? parseSessionStatus(probe.body) : null;
    setCsrfProof(parsed?.csrfToken);
    if (!parsed || parsed.principal.subjectReference !== this.#holder?.subject) void this.logout();
    return "reauth_required";
  }

  /** Revoke the exact session; reconcile one lost response and purge locally. */
  logout(): Promise<BffRevocationOutcome> {
    return this.#ending ?? this.#ended(this.#end("/logout", undefined));
  }

  /** Revoke every session of this principal (`Idempotency-Key` + `intent_id`). */
  revokeAll(): Promise<BffRevocationOutcome> {
    return this.#ending ?? this.#ended(this.#end("/revoke-all", newIntentId()));
  }

  #ended(started: Promise<BffRevocationOutcome>): Promise<BffRevocationOutcome> {
    const run = started.finally(() => {
      if (this.#ending === run) this.#ending = null;
    });
    this.#ending = run;
    return run;
  }

  async #end(path: "/logout" | "/revoke-all", intentId: string | undefined): Promise<BffRevocationOutcome> {
    // Invalidate pending login/status completions as soon as sign-out starts.
    const priorState = this.#state;
    if (path === "/logout") this.#set({ kind: "anonymous" });
    // Let rotation settle before revoking the handle it may have issued.
    if (this.#refreshing) await this.#refreshing.catch(() => undefined);
    this.#epoch += 1;
    this.#ends += 1;
    this.#set({ kind: "anonymous" });
    // Until the server confirms, the next load completes the logout first.
    this.deps.pendingLogout.set(true);
    // A reload loses the proof, but the cookie still needs server revocation.
    if (!getCsrfProof()) {
      const probe = readLogoutProbe(await this.#core("status"));
      if ("proof" in probe) setCsrfProof(probe.proof);
      else {
        // Only a revoked or release-refused (never sent) logout stops owing the server a revocation.
        if (probe.outcome !== "unconfirmed") this.deps.pendingLogout.set(false);
        await this.#fence(path === "/logout" ? "logout" : "revoked");
        return probe.outcome;
      }
    }
    const outcome = await sendRevocation(this.#fetch, path, intentId);
    if (outcome === "disabled") {
      this.deps.pendingLogout.set(false);
      this.#set(priorState);
      return "disabled";
    }
    if (outcome === "revoked") this.deps.pendingLogout.set(false);
    await this.#fence(path === "/logout" ? "logout" : "revoked");
    return outcome;
  }
}
let singleton: BffSessionClient | null = null;
export function createBffSessionClient(overrides: Partial<BffSessionClientDeps> = {}): BffSessionClient {
  return new BffSessionClient(bffSessionClientDeps(overrides));
}
/** The portal-wide client used by AuthContext in BFF mode. */
export function getBffSessionClient(): BffSessionClient {
  singleton ??= createBffSessionClient();
  return singleton;
}
/** Test seam. */
export function resetBffSessionClientForTest(): void {
  singleton = null;
}
