import { useCallback, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/useToast';
import {
  INVITATION_INTENT_REUSED,
  INVITATION_NOT_REVOCABLE,
  classifyInvitationActionError,
  newInvitationIntentId,
  reissueInvitation,
  revokeInvitation,
  type InvitationReasonClass,
} from '@/lib/api/invitation-revoke';
import { INVITATION_ACTION_COPY, type InvitationActionMode } from './invitation-actions-model';
import type { InvitationActionDialogProps } from './InvitationActionDialog';

export const STAFF_INVITATIONS_QUERY_KEY = ['staff-invitations'] as const;

interface Target {
  id: string;
  version: string;
  mode: InvitationActionMode;
  /** One intent per confirm dialog: a retry of the same confirm replays. */
  intentId: string;
}

function errorFor(error: unknown): { message: string; code: string | null } {
  const e = classifyInvitationActionError(error);
  const copy = INVITATION_ACTION_COPY.errors;
  if (e.transport) return { message: copy.transport, code: null };
  if (e.code === INVITATION_NOT_REVOCABLE) return { message: copy.notRevocable, code: e.code };
  if (e.code === INVITATION_INTENT_REUSED) return { message: copy.intentReused, code: e.code };
  if (e.status === 401 || e.status === 403) return { message: copy.denied, code: e.code };
  return { message: copy.generic, code: e.code };
}

/**
 * Revoke / Re-issue flow for the invitations list (feature 96 FR-007, FR-009).
 * Focus returns to the acted-on row after the dialog closes; when the row has
 * left the list (it is no longer pending) focus goes to the list container.
 */
export function useInvitationActions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState<InvitationReasonClass | ''>('');
  const [error, setError] = useState<{ message: string; code: string | null } | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  const fallbackRef = useRef<HTMLDivElement | null>(null);

  const registerRow = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) rows.current.set(id, el);
      else rows.current.delete(id);
    },
    [],
  );

  const restoreFocus = useCallback((id: string) => {
    window.setTimeout(() => {
      const row = rows.current.get(id);
      (row && row.isConnected ? row : fallbackRef.current)?.focus();
    }, 0);
  }, []);

  const mutation = useMutation({
    mutationFn: async (t: Target & { reason: InvitationReasonClass }) => {
      const input = { intent_id: t.intentId, base_version: t.version, reason_class: t.reason };
      if (t.mode === 'revoke') {
        await revokeInvitation(t.id, input);
        return { message: INVITATION_ACTION_COPY.revoke.done, warn: false };
      }
      const result = await reissueInvitation(t.id, input);
      return result.delivery_confirmed === false
        ? { message: INVITATION_ACTION_COPY.reissue.deliveryNotConfirmed, warn: true }
        : { message: INVITATION_ACTION_COPY.reissue.done, warn: false };
    },
    onSuccess: (outcome, t) => {
      toast({
        title: outcome.message,
        ...(outcome.warn ? { variant: 'destructive' as const } : {}),
      });
      setTarget(null);
      void queryClient.invalidateQueries({ queryKey: STAFF_INVITATIONS_QUERY_KEY });
      restoreFocus(t.id);
    },
    onError: (err) => setError(errorFor(err)),
  });

  const openAction = useCallback(
    (mode: InvitationActionMode, invitation: { id: string; version: string }) => {
      setReason('');
      setError(null);
      setTarget({ ...invitation, mode, intentId: newInvitationIntentId() });
    },
    [],
  );

  const close = useCallback(() => {
    if (mutation.isPending || !target) return;
    const id = target.id;
    setTarget(null);
    restoreFocus(id);
  }, [mutation.isPending, target, restoreFocus]);

  const dialogProps: InvitationActionDialogProps = {
    open: target !== null,
    mode: target?.mode ?? 'revoke',
    reason,
    // The intent is bound to its reason; a new reason is a new intent. The
    // base_version CAS still stops a second effect if an earlier attempt won.
    onReasonChange: (next) => {
      setReason(next);
      setTarget((t) => (t ? { ...t, intentId: newInvitationIntentId() } : t));
    },
    pending: mutation.isPending,
    error,
    onConfirm: () => {
      if (!target || reason === '') return;
      setError(null);
      mutation.mutate({ ...target, reason });
    },
    onClose: close,
  };

  return { openAction, dialogProps, registerRow, fallbackRef };
}
