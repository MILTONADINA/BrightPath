/** Only a non-authorizing flag survives reload; no identity or credential. */
const KEY = 'bp.web-session.pending-logout';
export function sessionFlag() {
  return {
    get: (): boolean => {
      try { return globalThis.sessionStorage?.getItem(KEY) === '1'; }
      catch { return false; }
    },
    set: (value: boolean): void => {
      try {
        if (value) globalThis.sessionStorage?.setItem(KEY, '1');
        else globalThis.sessionStorage?.removeItem(KEY);
      } catch { /* The server cookie remains bounded by its own expiry. */ }
    },
  };
}
