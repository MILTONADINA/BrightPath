/**
 * Forum lifecycle actions (FR-001): review, publish, suspend, close,
 * supersede and correct. Each is offered only when the server-derived
 * capability flags allow it and the current state admits it; each sends a
 * reason and the lifecycle_version the caller last read as base_version.
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import {
  useForumIntent,
  useLmsForumTransition,
  type ForumLifecycleAction,
  type LmsForumItem,
} from "@/hooks/queries/useLmsForumModel";
import { forumErrorMessage } from "./forumErrors";
import { ForumReasonDialog } from "./ForumNotices";

const ACTION_LABEL: Record<ForumLifecycleAction, string> = {
  review: "Mark as reviewed",
  publish: "Publish",
  suspend: "Suspend",
  close: "Close",
  supersede: "Supersede",
  correct: "Correct",
};

const DONE_LABEL: Record<ForumLifecycleAction, string> = {
  review: "Forum marked as reviewed.",
  publish: "Forum published.",
  suspend: "Forum suspended.",
  close: "Forum closed.",
  supersede: "Forum superseded.",
  correct: "Forum corrected.",
};

/** Mirrors the server's allowed source states (lms-forum-lifecycle.helper.ts). */
const FROM: Record<ForumLifecycleAction, readonly string[]> = {
  review: ["draft"],
  publish: ["reviewed", "suspended"],
  suspend: ["active"],
  close: ["active", "suspended"],
  supersede: ["draft", "reviewed", "active", "suspended", "closed"],
  correct: ["draft", "reviewed", "active", "suspended", "closed"],
};

/** Actions the caller may offer now: server capability AND an admitting state. */
export function availableForumActions(forum: LmsForumItem): ForumLifecycleAction[] {
  const caps = forum.capabilities;
  if (!caps) return [];
  const permitted = (action: ForumLifecycleAction) =>
    action === "review" ? caps.can_review : action === "publish" ? caps.can_publish : caps.can_manage;
  return (Object.keys(FROM) as ForumLifecycleAction[]).filter(
    (action) => permitted(action) && FROM[action].includes(forum.lifecycle_state),
  );
}

export interface ForumTransitionDialogProps {
  forum: LmsForumItem | null;
  action: ForumLifecycleAction | null;
  onClose: () => void;
  onDone?: (message: string) => void;
}

export function ForumTransitionDialog({ forum, action, onClose, onDone }: ForumTransitionDialogProps) {
  const transition = useLmsForumTransition();
  const [intentId, resetIntent] = useForumIntent();
  const close = () => {
    transition.reset();
    onClose();
  };
  return (
    <ForumReasonDialog
      open={!!forum && !!action}
      title={action ? `${ACTION_LABEL[action]}: ${forum?.title ?? ""}` : ""}
      confirmLabel={action ? ACTION_LABEL[action] : "Confirm"}
      description="The reason is recorded with this change."
      pending={transition.isPending}
      error={transition.error ? forumErrorMessage(transition.error) : null}
      onClose={close}
      onConfirm={(reason) => {
        if (!forum || !action) return;
        transition.mutate(
          { forumId: forum.id, action, baseVersion: forum.lifecycle_version, reason, intentId },
          {
            onSuccess: () => {
              resetIntent();
              onDone?.(DONE_LABEL[action]);
              close();
            },
          },
        );
      }}
    />
  );
}

export interface ForumLifecycleActionsProps {
  forum: LmsForumItem;
  onDone?: (message: string) => void;
}

export function ForumLifecycleActions({ forum, onDone }: ForumLifecycleActionsProps) {
  const [action, setAction] = useState<ForumLifecycleAction | null>(null);
  const actions = availableForumActions(forum);
  if (actions.length === 0) return null;
  return (
    <Box role="group" aria-label="Forum lifecycle actions" sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
      {actions.map((a) => (
        <Button key={a} size="small" variant="outlined" onClick={() => setAction(a)}>
          {ACTION_LABEL[a]}
        </Button>
      ))}
      <ForumTransitionDialog
        forum={action ? forum : null}
        action={action}
        onClose={() => setAction(null)}
        onDone={onDone}
      />
    </Box>
  );
}
