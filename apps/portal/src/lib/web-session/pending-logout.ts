/** Only a non-authorizing flag survives reload; no identity or credential. */
import { browserStore } from '@/lib/auth/durable-auth-storage';
export function sessionFlag() {
  return {
    get: (): boolean => {
      try {
        return browserStore.getItem('pendingLogout') === '1';
      } catch {
        return false;
      }
    },
    set: (value: boolean): void => {
      try {
        if (value) browserStore.setItem('pendingLogout', '1');
        else browserStore.removeItem('pendingLogout');
      } catch {
        /* The server cookie remains bounded by its own expiry. */
      }
    },
  };
}
