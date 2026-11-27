/**
 * FR-014 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): one immutable per-request
 * snapshot of live authority. Every decision after authentication reads this
 * snapshot only; nothing comes from a client claim, a cached role or a token
 * label. The snapshot is built once from live reads and deep-frozen; a second
 * attempt to attach one to the same request fails closed.
 */
export type Assurance = 'aal1' | 'aal2';

export interface AuthorizationSnapshot {
  readonly subjectId: string;
  readonly tenantId: string | null;
  /** ADR-006 leaf school; null is never a wildcard. */
  readonly leafSchoolId: string | null;
  readonly userActive: boolean;
  readonly tenantActive: boolean;
  readonly subscriptionActive: boolean;
  readonly assurance: Assurance;
  readonly revoked: boolean;
  /** Exact live capability grants scoped to (tenant, leaf school). */
  readonly capabilities: ReadonlySet<string>;
  readonly takenAt: string;
}

export interface LiveUserState {
  active: boolean;
  tenantId: string | null;
}

export interface LiveTenantState {
  active: boolean;
  subscriptionActive: boolean;
}

/** Live sources, read once per request. */
export interface AuthorizationSources {
  user(subjectId: string): Promise<LiveUserState | null>;
  tenant(tenantId: string): Promise<LiveTenantState | null>;
  /** Live grants of exact capabilities; deny-by-default until OWNER-GRANT-001. */
  grants(
    subjectId: string,
    tenantId: string,
    leafSchoolId: string | null,
  ): Promise<string[]>;
  revoked(subjectId: string): Promise<boolean>;
}

export interface VerifiedSession {
  /** Provider subject, already authenticated. */
  subjectId: string;
  /** Assurance proven by the provider for this session, not a client claim. */
  assurance: Assurance;
  /** Leaf school selected server-side (ADR-006), or null. */
  leafSchoolId: string | null;
}

export async function buildAuthorizationSnapshot(
  sources: AuthorizationSources,
  session: VerifiedSession,
  now: Date = new Date(),
): Promise<AuthorizationSnapshot> {
  const user = await sources.user(session.subjectId);
  const tenantId = user?.tenantId ?? null;
  const tenant = tenantId ? await sources.tenant(tenantId) : null;
  const grants =
    user?.active && tenantId && tenant?.active
      ? await sources.grants(session.subjectId, tenantId, session.leafSchoolId)
      : [];
  const revoked = await sources.revoked(session.subjectId);
  const caps = new Set(grants);
  const frozenCaps: ReadonlySet<string> = Object.freeze({
    has: (c: string) => caps.has(c),
    get size() {
      return caps.size;
    },
    forEach: (cb: (v: string, k: string, s: ReadonlySet<string>) => void) =>
      caps.forEach((v) => cb(v, v, frozenCaps)),
    entries: () => caps.entries(),
    keys: () => caps.keys(),
    values: () => caps.values(),
    [Symbol.iterator]: () => caps.values(),
  }) as ReadonlySet<string>;
  return Object.freeze({
    subjectId: session.subjectId,
    tenantId,
    leafSchoolId: session.leafSchoolId,
    userActive: user?.active === true,
    tenantActive: tenant?.active === true,
    subscriptionActive: tenant?.subscriptionActive === true,
    assurance: session.assurance,
    revoked,
    capabilities: frozenCaps,
    takenAt: now.toISOString(),
  });
}

const SNAPSHOT = Symbol.for('brightpath.authorizationSnapshot');

type Holder = { [SNAPSHOT]?: AuthorizationSnapshot };

export function attachSnapshot(
  req: object,
  snapshot: AuthorizationSnapshot,
): void {
  const holder = req as Holder;
  if (holder[SNAPSHOT] !== undefined) {
    throw new Error('authorization snapshot already taken for this request');
  }
  Object.defineProperty(holder, SNAPSHOT, {
    value: snapshot,
    writable: false,
    configurable: false,
    enumerable: false,
  });
}

export function readSnapshot(req: object): AuthorizationSnapshot | undefined {
  return (req as Holder)[SNAPSHOT];
}
