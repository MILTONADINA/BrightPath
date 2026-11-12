/**
 * Non-persistent storage for the Supabase client in BFF mode: whatever the SDK
 * writes lives in this tab's memory and is gone on reload, so no provider token
 * ever reaches localStorage, sessionStorage or IndexedDB (FR-004, FR-007).
 */
export function createMemoryAuthStorage(): Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem'
> {
  const entries = new Map<string, string>();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}
