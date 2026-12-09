import type { StoreArea } from './browser-store-keys';

type KeyedStorage = Pick<Storage, 'length' | 'key' | 'removeItem'>;

const SUPABASE_AUTH_KEY = /^(sb-.+-auth-token(-code-verifier|\.\d+)?|supabase\.auth\.token)$/;
const OTHER_CREDENTIAL_KEYS = new Set(['impersonation_token', 'csrf_token']);
export const isLegacyCredentialKey = (key: string): boolean =>
  SUPABASE_AUTH_KEY.test(key) || OTHER_CREDENTIAL_KEYS.has(key);

function keys(store: KeyedStorage): string[] {
  const result: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key !== null) result.push(key);
  }
  return result;
}

/** Internal mechanics. Only the owner supplies browser resolvers; no values are read. */
export function createBrowserPurges(resolve: (area: StoreArea) => KeyedStorage | undefined) {
  const safeResolve = (area: StoreArea) => {
    try {
      return resolve(area);
    } catch {
      return undefined;
    }
  };
  function removeMatching(
    area: StoreArea,
    matches: (key: string) => boolean,
    removed?: string[]
  ): number {
    const store = resolve(area);
    if (!store) return 0;
    const doomed = keys(store).filter(matches);
    for (const key of doomed) {
      store.removeItem(key);
      removed?.push(`${area}:${key}`);
    }
    return doomed.length;
  }
  function reverse(area: StoreArea, matches: (key: string) => boolean): number {
    const store = resolve(area);
    if (!store) return 0;
    let removed = 0;
    for (let i = store.length - 1; i >= 0; i--) {
      const key = store.key(i);
      if (key && matches(key)) {
        store.removeItem(key);
        removed++;
      }
    }
    return removed;
  }
  return {
    roles(userId?: string): void {
      if (userId) resolve('sessionStorage')?.removeItem(`authContext_roles_${userId}`);
      else reverse('sessionStorage', (key) => key.startsWith('authContext_roles_'));
    },
    sessionCaches(): void {
      reverse('sessionStorage', (key) => key.startsWith('authContext_roles_'));
      resolve('sessionStorage')?.removeItem('analytics_session_id');
    },
    authImpersonation(): void {
      const store = resolve('sessionStorage');
      for (const key of ['impersonation_token', 'impersonation_session_id', 'original_user_id'])
        store?.removeItem(key);
    },
    staleImpersonation(): void {
      const store = resolve('sessionStorage');
      for (const key of [
        'impersonation_token',
        'impersonation_session_id',
        'original_user_id',
        'impersonation_target_name',
        'impersonation_expires_at',
        'impersonation_end_intent',
      ])
        store?.removeItem(key);
    },
    perSessionLocal(): void {
      reverse(
        'localStorage',
        (key) =>
          key === 'csrf_token' ||
          ['onboarding_draft_', 'session_', 'rate_limit_'].some((prefix) => key.startsWith(prefix))
      );
    },
    offlineLocks(): void {
      removeMatching('localStorage', (key) => key.startsWith('brightpath:offline-sync-lock:'));
    },
    privateEntries(
      area: StoreArea,
      isPrivate: (key: string) => boolean,
      isCustody: (key: string) => boolean,
      removed: string[]
    ): void {
      removeMatching(area, (key) => isPrivate(key) && !isCustody(key), removed);
    },
    providerEntries(area: StoreArea, removed: string[]): void {
      removeMatching(area, isLegacyCredentialKey, removed);
    },
    legacyCredentials(): number {
      const purge = (store: KeyedStorage | undefined): number => {
        let removed = 0;
        if (!store) return removed;
        try {
          for (const key of keys(store)) {
            if (!isLegacyCredentialKey(key)) continue;
            store.removeItem(key);
            removed++;
          }
        } catch {
          /* Blocked storage: preserve the acknowledged removal count. */
        }
        return removed;
      };
      const local = resolve('localStorage');
      const session = resolve('sessionStorage');
      return purge(local) + purge(session);
    },
    custodyDrafts(keep: (physicalKey: string) => boolean): number {
      const store = safeResolve('localStorage');
      if (!store) return 0;
      let removed = 0;
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i);
        if (key?.startsWith('bp-custody:') && !keep(key)) {
          store.removeItem(key);
          removed++;
        }
      }
      return removed;
    },
    custodyInventory(): string[] {
      const store = safeResolve('localStorage');
      return store ? keys(store).filter((key) => key.startsWith('bp-custody:')) : [];
    },
    examViews(): number {
      const store = safeResolve('localStorage');
      if (!store) return 0;
      const doomed = keys(store).filter((key) => key.startsWith('bp.tertiaryExamView.v1:'));
      for (const key of doomed) store.removeItem(key);
      return doomed.length;
    },
  };
}
