import { useEffect, useState, type ReactNode } from 'react';
import { PendingSchoolNotice } from '@/components/auth/pending-school/PendingSchoolNotice';
import { getBffSessionClient } from './bff-session-client';
import { useBffSessionState } from './use-bff-session';
import { BFF_COPY } from './bff-session-types';

/** Presentation only: never admits a principal or changes the release gate. */
export function PendingSchoolBoundary({ children, onSignOut }: {
  children: ReactNode;
  onSignOut: () => Promise<void>;
}) {
  const client = getBffSessionClient();
  const state = useBffSessionState(client);
  // A cold status refusal is not evidence of successful sign-in in this tab.
  const pending = state.kind === 'operations_not_enabled' && client.signIns.generation() > 0;
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pending) setHeld(true);
    else if (state.kind === 'authenticated' || state.kind === 'anonymous') setHeld(false);
  }, [pending, state.kind]);

  const retry = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await client.status();
      if (next.kind === 'unavailable') setError(BFF_COPY[next.reason]);
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSignOut();
    } catch {
      // An anonymous local state alone does not prove server revocation.
      setError(BFF_COPY.signOutUnconfirmed);
    } finally {
      setBusy(false);
    }
  };

  const waiting = held && state.kind !== 'authenticated' && state.kind !== 'anonymous';
  if (!pending && !waiting && !busy && !error) return children;
  return <PendingSchoolNotice busy={busy} error={error} onRetry={() => void retry()} onSignOut={() => void signOut()} />;
}
