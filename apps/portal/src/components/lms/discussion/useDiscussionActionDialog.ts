import { useCallback, useRef, useState } from 'react';
import {
  useLmsDiscussionAction,
  type LmsDiscussionActionResult,
  type LmsDiscussionActionVariables,
} from '@/hooks/queries/useLmsDiscussion';
import { discussionRefusal, type DiscussionRefusal } from './discussionErrors';
import { useDiscussionIntent } from './useDiscussionIntent';

type WithoutIntent<T> = T extends unknown ? Omit<T, 'intentId'> : never;
export type DiscussionActionRequest = WithoutIntent<LmsDiscussionActionVariables>;

export interface ActiveDiscussionAction {
  key: string;
  /** The version the user saw when they opened the dialog. */
  baseVersion: number;
}

/**
 * Shared state of a transition dialog: which action is open, the version the
 * user acted on (captured at open so a background refresh never changes what
 * they are deciding on), the triggering control for focus return, the intent
 * id reused across retries, and the coded refusal.
 */
export function useDiscussionActionDialog(topicId: string, announce: (message: string) => void) {
  const mutation = useLmsDiscussionAction(topicId);
  const { intentFor, settle } = useDiscussionIntent();
  const [active, setActive] = useState<ActiveDiscussionAction | null>(null);
  // Kept after close so the dialog stays mounted through its exit transition
  // and can return focus to the trigger.
  const [last, setLast] = useState<ActiveDiscussionAction | null>(null);
  const [refusal, setRefusal] = useState<DiscussionRefusal | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const open = useCallback((key: string, trigger: HTMLElement | null, baseVersion: number) => {
    triggerRef.current = trigger;
    setRefusal(null);
    const next = { key, baseVersion };
    setActive(next);
    setLast(next);
  }, []);

  const close = useCallback(() => {
    setActive(null);
    setRefusal(null);
  }, []);

  const submit = useCallback(
    (request: DiscussionActionRequest, successMessage: (result: LmsDiscussionActionResult) => string) => {
      const intentId = intentFor(request);
      mutation.mutate({ ...request, intentId } as LmsDiscussionActionVariables, {
        onSuccess: (result) => {
          settle();
          setActive(null);
          setRefusal(null);
          announce(successMessage(result));
        },
        onError: (error) => {
          const r = discussionRefusal(error);
          setRefusal(r);
          announce(r.message);
        },
      });
    },
    [announce, intentFor, mutation, settle],
  );

  return {
    active,
    last,
    open,
    close,
    submit,
    refusal,
    pending: mutation.isPending,
    triggerRef,
  };
}
