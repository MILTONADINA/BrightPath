/**
 * One topic thread (FR-002/FR-003). Pin/unpin and lock/unlock appear only
 * when the server returns the capability; each is an attributable transition
 * with a reason and the topic's state_version as base_version, and its
 * outcome is announced in a polite live region. A 403 or 404 read renders the
 * neutral denied state. Counters are shown as telemetry text only.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import {
  useForumIntent,
  useLmsTopic,
  useLmsTopicTransition,
  type LmsTopicRead,
  type TopicModerationAction,
} from "@/hooks/queries/useLmsForumModel";
import { forumErrorMessage, isForumReadDenied } from "./forumErrors";
import { ForumDenied, ForumReasonDialog } from "./ForumNotices";
import { ForumRichText } from "./ForumRichText";
import { ReplyList } from "./ReplyList";
import { htmlToForumDoc } from "./richTextDoc";
import { ReplyComposer } from "./TopicComposer";

const ACTION_LABEL: Record<TopicModerationAction, string> = {
  pin: "Pin topic",
  unpin: "Unpin topic",
  lock: "Lock topic",
  unlock: "Unlock topic",
};

const ANNOUNCE: Record<TopicModerationAction, string> = {
  pin: "Topic pinned.",
  unpin: "Topic unpinned.",
  lock: "Topic locked. Replies are closed.",
  unlock: "Topic unlocked. Replies are open.",
};

/** Moderation actions offered now: server capability AND current state. */
export function topicModerationActions(topic: LmsTopicRead): TopicModerationAction[] {
  const out: TopicModerationAction[] = [];
  if (topic.capabilities.can_pin) out.push(topic.pin_state === "pinned" ? "unpin" : "pin");
  if (topic.capabilities.can_lock) out.push(topic.lock_state === "locked" ? "unlock" : "lock");
  return out;
}

export interface TopicThreadProps {
  topicId: string;
  onBack: () => void;
}

export function TopicThread({ topicId, onBack }: TopicThreadProps) {
  const topic = useLmsTopic(topicId);
  const transition = useLmsTopicTransition();
  const [intentId, resetIntent] = useForumIntent();
  const [action, setAction] = useState<TopicModerationAction | null>(null);
  const [announcement, setAnnouncement] = useState("");

  if (topic.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading topic">
        <Skeleton variant="text" width="60%" height={40} />
        <Skeleton variant="rounded" height={120} />
      </Box>
    );
  }
  if (topic.error) {
    if (isForumReadDenied(topic.error)) return <ForumDenied onBack={onBack} />;
    return (
      <Alert severity="error" role="alert">
        This topic could not be loaded. Check your connection and try again.
      </Alert>
    );
  }
  const data = topic.data;
  if (!data) return <ForumDenied onBack={onBack} />;
  const locked = data.lock_state === "locked";
  const actions = topicModerationActions(data);

  const confirm = (reason: string) => {
    if (!action) return;
    transition.mutate(
      { topicId: data.id, action, baseVersion: data.state_version, reason, intentId },
      {
        onSuccess: () => {
          resetIntent();
          setAnnouncement(ANNOUNCE[action]);
          setAction(null);
        },
      },
    );
  };

  return (
    <Box component="article" aria-labelledby="topic-title" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box role="status" aria-live="polite" data-testid="forum-live-region" sx={{ position: "absolute", left: -10000 }}>
        {announcement}
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
          <Typography id="topic-title" component="h2" variant="h6" sx={{ overflowWrap: "anywhere" }}>
            {data.title}
          </Typography>
          {data.pin_state === "pinned" && <Chip size="small" color="primary" label="Pinned" />}
          {locked && <Chip size="small" label="Locked" />}
        </Box>
        <ForumRichText doc={data.body ?? htmlToForumDoc(data.body_html)} />
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          {data.counters.views.toLocaleString()} views · {data.counters.replies.toLocaleString()} replies
        </Typography>
        {actions.length > 0 && (
          <Box role="toolbar" aria-label="Topic moderation" sx={{ display: "flex", gap: 1, mt: 2, flexWrap: "wrap" }}>
            {actions.map((a) => (
              <Button
                key={a}
                size="small"
                variant="outlined"
                onClick={() => {
                  transition.reset();
                  setAction(a);
                }}
              >
                {ACTION_LABEL[a]}
              </Button>
            ))}
          </Box>
        )}
      </Paper>
      <Typography component="h3" variant="subtitle1">
        Replies
      </Typography>
      <ReplyList topic={data} onAnnounce={setAnnouncement} />
      {locked ? (
        <Alert severity="info">This topic is locked. New replies are closed.</Alert>
      ) : (
        <ReplyComposer topicId={data.id} />
      )}
      <ForumReasonDialog
        open={!!action}
        title={action ? ACTION_LABEL[action] : ""}
        confirmLabel={action ? ACTION_LABEL[action] : "Confirm"}
        description="The reason is recorded with this change."
        pending={transition.isPending}
        error={transition.error ? forumErrorMessage(transition.error) : null}
        onClose={() => setAction(null)}
        onConfirm={confirm}
      />
    </Box>
  );
}
