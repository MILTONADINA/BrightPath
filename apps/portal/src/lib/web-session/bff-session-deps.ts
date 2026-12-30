import { sessionFlag } from "./pending-logout";
import type { FetchLike } from "./bff-session-http";
import { purgeLocalPrivateState, type PurgeReason } from "./local-private-state";

/** What a BffSessionClient (bff-session-client.ts) is built from; tests replace any of it. */
export interface BffSessionClientDeps {
  fetch: FetchLike;
  purge: (reason: PurgeReason, ownerUserId: string | null) => Promise<unknown>;
  /** Survives reload only as a flag; holds no identifier or credential. */
  pendingLogout: { get(): boolean; set(value: boolean): void };
}

/** The browser defaults: global fetch, the FR-018 local purge and the sessionStorage pending-logout flag. */
export function bffSessionClientDeps(overrides: Partial<BffSessionClientDeps> = {}): BffSessionClientDeps {
  return {
    fetch: overrides.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    purge: overrides.purge ?? ((reason, ownerUserId) => purgeLocalPrivateState({ reason, ownerUserId })),
    pendingLogout: overrides.pendingLogout ?? sessionFlag(),
  };
}
