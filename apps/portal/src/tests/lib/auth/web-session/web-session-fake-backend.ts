/**
 * Test double of the ADR-005 transition routes for portal unit canaries. It
 * models the browser cookie jar (shared by every tab), handle rotation, the
 * session-bound CSRF value and revocation. Provider tokens stay in its custody;
 * `leakTokens` simulates a backend defect that adds credential fields to the
 * projection, so tests can prove the portal's allowlist drops them.
 * Not a browser and not the backend: only the portal's own contract.
 */

// Assembled at runtime so no source line carries a token-shaped literal.
export const PROVIDER_ACCESS_CANARY = [
  'eyJ',
  'hbGciOiJIUzI1NiJ9',
  '.',
  'eyJzdWIiOiJjYW5hcnkiLCJpYXQiOjB9',
  '.',
  'Y2FuYXJ5LXNpZ25hdHVyZS1jYW5hcnk',
].join('');
export const PROVIDER_REFRESH_CANARY = ['provider', 'refresh', 'canary', 'v1'].join('-');
export const CANARIES = [PROVIDER_ACCESS_CANARY, PROVIDER_REFRESH_CANARY];
/** Any JWT-shaped value (three base64url segments) is a provider-token shape. */
export const JWT_SHAPE = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/;

export const USER_ID = '20000000-0000-4000-8000-0000000000c1';
export const OTHER_USER_ID = '20000000-0000-4000-8000-0000000000c2';
export const TENANT_ID = '30000000-0000-4000-8000-0000000000c1';
export const EMAIL = 'teacher@school.example';
export const OTHER_EMAIL = 'principal@school.example';
export const PASSWORD = 'correct horse battery staple';
/** The backend's read of the provider's own account row (auth.users). */
export const EMAIL_CONFIRMED_AT = '2026-09-01T08:00:00.000Z';

interface ServerSession {
  userId: string;
  email: string;
  /** REFRESHING models bff_claim_refresh: bff_read_session serves ACTIVE rows only. */
  state: 'ACTIVE' | 'REFRESHING' | 'REVOKED';
  handle: string;
}

interface RefreshHold {
  gate: Promise<void>;
  open: () => void;
  rotated: Promise<void>;
  markRotated: () => void;
}

export function csrfFor(handle: string): string {
  return `c${handle}`.padEnd(43, 'x').slice(0, 43);
}

export class FakeBffBackend {
  /** The browser's `__Host-bp_session` cookie (HttpOnly: tests read it, the portal cannot). */
  jar: string | null = null;
  available = true;
  leakTokens = false;
  accessExpired = false;
  emailConfirmedAt: string | null = EMAIL_CONFIRMED_AT;
  /** Routes answered 403 'Web session request refused' (e.g. a retired-key cookie). */
  readonly refused = new Set<string>();
  readonly calls: Array<{
    route: string;
    method: string;
    csrf: string | null;
    credentials: RequestInit['credentials'];
    cache: RequestInit['cache'];
    redirect: RequestInit['redirect'];
  }> = [];
  private readonly sessions = new Map<string, ServerSession>();
  private readonly history = new Map<string, ServerSession>();
  private sequence = 0;
  private hold: RefreshHold | null = null;

  routeCount(route: string): number {
    return this.calls.filter((call) => call.route === route).length;
  }

  /**
   * Hold the next refresh between its durable claim and its finalization, as a
   * slow identity provider does: meanwhile the row is REFRESHING, so `current`
   * and any other refresh of it answer 401, exactly like the real server.
   * `release()` resolves once the held refresh has rotated (or failed).
   */
  holdNextRefresh(): { release(): Promise<void> } {
    let open!: () => void;
    let markRotated!: () => void;
    const gate = new Promise<void>((done) => (open = done));
    const rotated = new Promise<void>((done) => (markRotated = done));
    this.hold = { gate, open, rotated, markRotated };
    return {
      release: () => {
        open();
        return rotated;
      },
    };
  }

  revokeCurrent(): void {
    const session = this.jar ? this.history.get(this.jar) : undefined;
    if (session) session.state = 'REVOKED';
  }

  private handle(): string {
    this.sequence += 1;
    return `h${this.sequence}${'0'.repeat(8)}`;
  }

  private json(status: number, data?: unknown): Response {
    return new Response(
      data === undefined
        ? null
        : JSON.stringify({ success: status < 400, data, meta: { timestamp: 't' } }),
      { status, headers: { 'Content-Type': 'application/json' } },
    );
  }

  private projection(session: ServerSession) {
    const now = Date.now();
    return {
      principal: {
        userId: session.userId,
        email: session.email,
        tenantId: TENANT_ID,
        scope: 'tenant',
        mustChangePassword: false,
        emailConfirmedAt: this.emailConfirmedAt,
      },
      csrfToken: csrfFor(session.handle),
      accessExpiresAt: new Date(now + 300_000).toISOString(),
      idleExpiresAt: new Date(now + 600_000).toISOString(),
      expiresAt: new Date(now + 3_600_000).toISOString(),
      ...(this.leakTokens
        ? {
            accessToken: PROVIDER_ACCESS_CANARY,
            refresh_token: PROVIDER_REFRESH_CANARY,
            providerSession: { access_token: PROVIDER_ACCESS_CANARY },
          }
        : {}),
    };
  }

  private create(userId: string, email: string): ServerSession {
    const session: ServerSession = { userId, email, state: 'ACTIVE', handle: this.handle() };
    this.sessions.set(session.handle, session);
    this.history.set(session.handle, session);
    this.jar = session.handle;
    return session;
  }

  readonly fetch = async (input: string, init: RequestInit): Promise<Response> => {
    const route = input.replace('/api/v1/auth/web-session/', '');
    const headers = new Headers(init.headers);
    const csrf = headers.get('X-BP-CSRF');
    this.calls.push({
      route,
      method: String(init.method),
      csrf,
      credentials: init.credentials,
      cache: init.cache,
      redirect: init.redirect,
    });
    if (!input.startsWith('/api/v1/auth/web-session/')) throw new Error(`unexpected ${input}`);
    if (headers.has('Authorization') || this.refused.has(route))
      return this.json(403, { message: 'Web session request refused' });
    if (!this.available) return this.json(503, { message: 'Web session sign-in is disabled' });
    const active = this.jar ? this.sessions.get(this.jar) : undefined;
    switch (route) {
      case 'login': {
        const body = JSON.parse(String(init.body)) as { email: string; password: string };
        const userId = body.email === EMAIL ? USER_ID : body.email === OTHER_EMAIL ? OTHER_USER_ID : null;
        if (!userId || body.password !== PASSWORD) return this.json(401, { message: 'Authentication failed' });
        if (active) active.state = 'REVOKED';
        return this.json(200, this.projection(this.create(userId, body.email)));
      }
      case 'current':
        if (!active || active.state !== 'ACTIVE' || this.accessExpired)
          return this.json(401, { message: 'BFF session is unavailable' });
        return this.json(200, this.projection(active));
      case 'csrf':
        return this.jar ? this.json(200, { csrfToken: csrfFor(this.jar) }) : this.json(401, {});
      case 'refresh': {
        if (!this.jar) return this.json(401, {});
        if (csrf !== csrfFor(this.jar)) return this.json(403, { message: 'Web session request refused' });
        if (!active || active.state !== 'ACTIVE') return this.json(401, {});
        // The durable claim: until finalization the row cannot authenticate.
        active.state = 'REFRESHING';
        const hold = this.hold;
        if (hold) {
          this.hold = null;
          await hold.gate;
        }
        if (active.state !== 'REFRESHING') {
          hold?.markRotated();
          return this.json(401, {}); // revoked while the provider call was in flight
        }
        active.state = 'ACTIVE';
        this.sessions.delete(active.handle);
        active.handle = this.handle();
        this.sessions.set(active.handle, active);
        this.history.set(active.handle, active);
        this.jar = active.handle;
        this.accessExpired = false;
        hold?.markRotated();
        return this.json(200, this.projection(active));
      }
      case 'logout': {
        if (this.jar) {
          if (csrf !== csrfFor(this.jar)) return this.json(403, { message: 'Web session request refused' });
          const located = this.history.get(this.jar);
          if (located) located.state = 'REVOKED';
        }
        this.jar = null;
        return new Response(null, { status: 204 });
      }
      default:
        return this.json(404, {});
    }
  };
}

/** Two connected in-memory BroadcastChannel stand-ins (one per tab). */
export function channelPair() {
  type Listener = (event: MessageEvent) => void;
  const listeners: [Listener[], Listener[]] = [[], []];
  const make = (self: 0 | 1) => ({
    postMessage(message: unknown) {
      const peer = listeners[self === 0 ? 1 : 0];
      setTimeout(() => {
        for (const listener of peer) listener({ data: message } as MessageEvent);
      }, 0);
    },
    addEventListener(_type: 'message', listener: Listener) {
      listeners[self].push(listener);
    },
  });
  return [make(0), make(1)] as const;
}

/** Everything script can read outside the store: Web Storage and document.cookie. */
export function scriptReadableState(): string {
  const dump: Array<string | null> = [];
  for (const storage of [localStorage, sessionStorage]) {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) dump.push(key, storage.getItem(key));
    }
  }
  dump.push(document.cookie);
  return JSON.stringify(dump);
}
