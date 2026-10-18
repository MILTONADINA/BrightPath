import { createWebSessionApi, type WebSessionApi, type WebSessionResult } from './api';
import type { WebSession, WebSessionPrincipal } from './contract';

export type WebSessionStatus = 'unknown' | 'signed-in' | 'signed-out' | 'unavailable';
export interface WebSessionSnapshot {
  status: WebSessionStatus;
  principal: WebSessionPrincipal | null;
}
export type WebSessionLoginOutcome = 'signed-in' | 'invalid' | 'throttled' | 'unavailable';

/** Cross-tab notices carry no credential, CSRF value or identity. */
type PeerNotice = { type: 'signed-in' | 'signed-out' | 'rotated' };
export interface PeerChannel {
  postMessage(message: PeerNotice): void;
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
}

/**
 * Delays (ms) between re-reads of `current` after a refused or unauthenticated
 * refresh. The server answers 401 for a session's whole REFRESHING window
 * (another tab's refresh holds it while the provider responds), so a 401 there
 * is final only after this bounded schedule (about 7.75 s in total).
 */
const ROTATION_REREAD_DELAYS_MS: readonly number[] = [250, 500, 1000, 2000, 4000];
export type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function defaultChannel(): PeerChannel | null {
  try {
    return typeof BroadcastChannel === 'function'
      ? new BroadcastChannel('brightpath-web-session')
      : null;
  } catch {
    return null;
  }
}

/**
 * INV-SEC-028 in-memory web session state. It holds only the allowlisted
 * principal, lifetimes and the session-bound CSRF value; the HttpOnly cookie
 * is invisible to it and no provider credential ever reaches it. Nothing is
 * written to Web Storage, cookies, IndexedDB or caches. Refresh is single-flight
 * per tab; a tab that lost a cross-tab rotation re-reads the shared cookie's
 * session instead of treating the refusal as sign-out.
 */
export class WebSessionStore {
  #session: WebSession | null = null;
  #status: WebSessionStatus = 'unknown';
  #refreshing: Promise<boolean> | null = null;
  #bootstrapping: Promise<WebSessionStatus> | null = null;
  readonly #listeners = new Set<() => void>();

  constructor(
    private readonly api: WebSessionApi = createWebSessionApi(),
    private readonly channel: PeerChannel | null = defaultChannel(),
    private readonly sleep: Sleep = realSleep,
  ) {
    channel?.addEventListener('message', (event) => {
      void this.#onPeer(event.data as PeerNotice | undefined);
    });
  }

  snapshot(): WebSessionSnapshot {
    return {
      status: this.#status,
      principal: this.#session ? { ...this.#session.principal } : null,
    };
  }

  currentUserId(): string | null {
    return this.#status === 'signed-in' ? (this.#session?.principal.userId ?? null) : null;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(status: WebSessionStatus, session: WebSession | null): void {
    const changed =
      status !== this.#status ||
      session?.principal.userId !== this.#session?.principal.userId;
    this.#status = status;
    this.#session = session;
    if (changed) for (const listener of [...this.#listeners]) listener();
  }

  #post(type: PeerNotice['type']): void {
    try {
      this.channel?.postMessage({ type });
    } catch {
      /* closed channel: other tabs re-read on their next request */
    }
  }

  /**
   * Adopt a server-confirmed session, or apply a definitive refusal; an outage
   * keeps state. Called only with FINAL outcomes: a refusal that a re-read of
   * the shared cookie could still overturn is never published, because every
   * listener treats signed-out as real (client-data flush, redirect).
   */
  #settle(result: WebSessionResult): boolean {
    if (result.kind === 'session') {
      this.#set('signed-in', result.session);
      return true;
    }
    if (result.kind === 'unauthenticated' || result.kind === 'refused')
      this.#set('signed-out', null);
    return false;
  }

  /**
   * The shared cookie's session after this tab's refresh was refused. Another
   * tab may hold it mid-rotation, when `current` also answers 401, so a 401 is
   * re-read on the bounded schedule; a session, a 403 or an outage is final.
   */
  async #rereadAfterRefusal(): Promise<WebSessionResult> {
    let result = await this.api.current();
    for (const delay of ROTATION_REREAD_DELAYS_MS) {
      if (result.kind !== 'unauthenticated') return result;
      await this.sleep(delay);
      result = await this.api.current();
    }
    return result;
  }

  async #probe(): Promise<string | null> {
    const result = await this.api.csrf();
    if (result.kind !== 'csrf') return null;
    if (this.#session) this.#session = { ...this.#session, csrfToken: result.csrfToken };
    return result.csrfToken;
  }

  bootstrap(): Promise<WebSessionStatus> {
    this.#bootstrapping ??= this.#bootstrap().finally(() => {
      this.#bootstrapping = null;
    });
    return this.#bootstrapping;
  }

  async #bootstrap(): Promise<WebSessionStatus> {
    let outcome: WebSessionResult = await this.api.current();
    let rotated = false;
    if (outcome.kind === 'unauthenticated') {
      // `current` 401s once the provider access token expired; a still-valid
      // cookie refreshes through the explicit transition (ADR-005).
      const csrf = await this.api.csrf();
      if (csrf.kind !== 'csrf') outcome = csrf;
      else {
        outcome = await this.api.refresh(csrf.csrfToken);
        rotated = outcome.kind === 'session';
        // A concurrent reload in another tab may have won (or still hold) the
        // rotation: the shared cookie is the answer, not this tab's losing claim.
        if (outcome.kind === 'unauthenticated' || outcome.kind === 'refused')
          outcome = await this.#rereadAfterRefusal();
      }
    }
    if (this.#settle(outcome)) {
      if (rotated) this.#post('rotated');
    } else if (outcome.kind === 'unavailable' || outcome.kind === 'throttled') {
      this.#set('unavailable', null);
    }
    return this.#status;
  }

  async login(email: string, password: string): Promise<WebSessionLoginOutcome> {
    const result = await this.api.login(email, password);
    if (result.kind === 'session') {
      this.#set('signed-in', result.session);
      this.#post('signed-in');
      return 'signed-in';
    }
    if (result.kind === 'unauthenticated') return 'invalid';
    if (result.kind === 'throttled') return 'throttled';
    return 'unavailable';
  }

  /**
   * Revoke server-side. Only a confirmed revocation clears local state: the
   * HttpOnly cookie is beyond JavaScript's reach, so on a shared device an
   * unconfirmed logout must be reported, never presented as signed out.
   */
  async logout(): Promise<boolean> {
    let result = await this.api.logout(this.#session?.csrfToken ?? (await this.#probe()));
    if (result.kind === 'refused') {
      // Another tab rotated the cookie: retry once with the current value.
      const fresh = await this.#probe();
      if (fresh) result = await this.api.logout(fresh);
    }
    if (result.kind !== 'signed-out') return false;
    this.#set('signed-out', null);
    this.#post('signed-out');
    return true;
  }

  refresh(): Promise<boolean> {
    this.#refreshing ??= this.#refresh().finally(() => {
      this.#refreshing = null;
    });
    return this.#refreshing;
  }

  async #refresh(): Promise<boolean> {
    const csrf = this.#session?.csrfToken ?? (await this.#probe());
    if (!csrf) return this.#settle(await this.api.current());
    const result = await this.api.refresh(csrf);
    if (result.kind === 'session') {
      this.#set('signed-in', result.session);
      this.#post('rotated');
      return true;
    }
    if (result.kind === 'unavailable' || result.kind === 'throttled') return false;
    // 401 (another tab holds or won the claim) or 403 (CSRF bound to a handle
    // another tab already rotated): the shared cookie may carry a fresh session,
    // so nothing is published until the bounded re-read settles the outcome.
    return this.#settle(await this.#rereadAfterRefusal());
  }

  /**
   * Adopt the replacement session a server-side credential change returned.
   * The response already set the new HttpOnly cookie; peers re-read it.
   */
  adopt(session: WebSession): void {
    this.#set('signed-in', session);
    this.#post('rotated');
  }

  getCsrfToken(): Promise<string | null> {
    return this.#session ? Promise.resolve(this.#session.csrfToken) : this.#probe();
  }

  reloadCsrfToken(): Promise<string | null> {
    return this.#probe();
  }

  /** Forget local state without network (terminal 401 or a peer sign-out). */
  clear(): void {
    this.#set('signed-out', null);
  }

  /** A peer notice follows a completed rotation or login: one read is final. */
  async #onPeer(notice: PeerNotice | undefined): Promise<void> {
    if (notice?.type === 'signed-out') return this.clear();
    if (notice?.type === 'signed-in' || notice?.type === 'rotated')
      this.#settle(await this.api.current());
  }
}

let shared: WebSessionStore | null = null;

/** Lazily created so legacy-mode builds never open a channel or probe. */
export function getWebSessionStore(): WebSessionStore {
  shared ??= new WebSessionStore();
  return shared;
}
