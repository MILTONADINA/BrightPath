import { useEffect, useState } from 'react';
import {
  releaseCeremonyToken,
  takeCeremonyToken,
  type CeremonyLinkKind,
} from '@/lib/auth/web-session/ceremony-link';

/**
 * The single-use token of the emailed link this page was opened from (INV-SEC-030).
 * It is read from the URL fragment once and stripped from the address bar; a
 * fresh link pasted into the same tab arrives as a `hashchange`. `spent()`
 * forgets it once the ceremony ended, so a finished link is not kept in memory.
 */
export function useCeremonyToken(kind: CeremonyLinkKind) {
  const [token, setToken] = useState<string | null>(() => takeCeremonyToken(kind));
  useEffect(() => {
    const onHashChange = () => {
      const next = takeCeremonyToken(kind);
      if (next) setToken(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [kind]);
  // The page leaves: the token is not kept for a later visit to the same path.
  useEffect(() => releaseCeremonyToken, []);
  return {
    token,
    spent: () => {
      releaseCeremonyToken();
      setToken(null);
    },
  };
}
