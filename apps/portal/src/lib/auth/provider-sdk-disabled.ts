/**
 * FR-005 (ADR-005, CLAUDE.md rule 3): the supabase-js stand-in used in BFF
 * mode. No provider client is constructed, so no provider session is read
 * from or persisted to browser storage, no refresh timer runs and no
 * `#access_token` URL fragment is consumed.
 *
 * Any use (`.auth`, `.from`, `.rpc`, `.storage`, `.functions`, `.channel`, ...)
 * throws `ProviderSdkDisabledError`, so a missed call site fails closed rather
 * than reaching the provider. Promise-detection and inspection probes
 * (`then`, symbols, `toJSON`) read as undefined so the stand-in is never
 * mistaken for a thenable and can be logged safely.
 */
export class ProviderSdkDisabledError extends Error {
  readonly kind = 'unavailable' as const;

  constructor(member: string) {
    super(`Provider SDK is disabled in BFF session mode (${member})`);
    this.name = 'ProviderSdkDisabledError';
  }
}

const INERT_MEMBERS: ReadonlySet<string> = new Set(['then', 'toJSON', '$$typeof', 'constructor']);

export function createDisabledProviderClient<T extends object>(): T {
  const target = Object.create(null) as object;
  return new Proxy(target, {
    get(_target, property) {
      if (typeof property === 'symbol' || INERT_MEMBERS.has(property)) return undefined;
      throw new ProviderSdkDisabledError(property);
    },
    set(_target, property) {
      throw new ProviderSdkDisabledError(String(property));
    },
    has() {
      return false;
    },
  }) as T;
}
