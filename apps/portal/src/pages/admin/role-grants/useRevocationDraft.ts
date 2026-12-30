import { useState } from 'react';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';

/** A refused request is still a draft, even while its dialog is closed. */
export function useRevocationDraft() {
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [grantId, setGrantId] = useState('');
  const [reason, setReason] = useState('');
  const guardedLeave = useGuardedLeave();
  const closeRevoke = () => {
    setRevokeOpen(false);
    setGrantId('');
    setReason('');
  };
  const openRevoke = (id: string) => {
    if (!grantId || id === grantId) {
      setGrantId(id);
      setRevokeOpen(true);
      return;
    }
    void guardedLeave(async () => {
      setGrantId(id);
      setReason('');
      setRevokeOpen(true);
    });
  };
  return { revokeOpen, setRevokeOpen, grantId, reason, setReason, closeRevoke, openRevoke };
}
