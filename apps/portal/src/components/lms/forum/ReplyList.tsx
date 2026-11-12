/**
 * Replies of one topic (FR-003). An endorsed reply shows a badge naming the
 * endorsed reply version; a revoked endorsement shows nothing. Endorse and
 * revoke are offered only when the server returns can_endorse, and each names
 * the exact reply version. No safeguarding control exists here: the reveal is
 * disabled server-side until LB-07/LB-08 approve it.
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import VerifiedIcon from "@mui/icons-material/Verified";
import {
  useForumIntent,
  useLmsEndorsement,
  type LmsReplyRead,
  type LmsTopicRead,
} from "@/hooks/queries/useLmsForumModel";
import { forumErrorMessage } from "./forumErrors";
import { ForumReasonDialog } from "./ForumNotices";
import { ForumRichText } from "./ForumRichText";
import { htmlToForumDoc } from "./richTextDoc";

/** The endorsed version, or null when the reply is not (or no longer) endorsed. */
export function endorsedVersionOf(reply: LmsReplyRead): number | null {
  return reply.endorsement_state === "endorsed" && reply.endorsed_version != null
    ? reply.endorsed_version
    : null;
}

export interface ReplyListProps {
  topic: LmsTopicRead;
  onAnnounce: (message: string) => void;
}

export function ReplyList({ topic, onAnnounce }: ReplyListProps) {
  const endorsement = useLmsEndorsement();
  const [intentId, resetIntent] = useForumIntent();
  const [target, setTarget] = useState<{ reply: LmsReplyRead; revoke: boolean } | null>(null);

  if (topic.replies.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 2 }}>
        No replies yet.
      </Typography>
    );
  }

  const confirm = (reason: string) => {
    if (!target) return;
    const { reply, revoke } = target;
    endorsement.mutate(
      {
        topicId: topic.id,
        replyId: reply.id,
        revoke,
        replyVersion: revoke ? (reply.endorsed_version ?? reply.current_version) : reply.current_version,
        baseVersion: reply.state_version,
        reason,
        intentId,
      },
      {
        onSuccess: () => {
          resetIntent();
          setTarget(null);
          onAnnounce(revoke ? "Endorsement revoked." : "Reply endorsed.");
        },
      },
    );
  };

  return (
    <Box component="ol" aria-label="Replies" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5 }}>
      {topic.replies.map((reply) => {
        const endorsed = endorsedVersionOf(reply);
        return (
          <Paper component="li" key={reply.id} variant="outlined" sx={{ p: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}>
              <Typography variant="caption" color="text.secondary">
                {new Date(reply.created_at).toLocaleString()}
              </Typography>
              {endorsed != null && (
                <Chip
                  size="small"
                  color="success"
                  icon={<VerifiedIcon />}
                  label={`Endorsed answer (version ${endorsed})`}
                />
              )}
            </Box>
            <ForumRichText doc={reply.body ?? htmlToForumDoc(reply.body_html)} />
            {topic.capabilities.can_endorse && (
              <Box sx={{ mt: 1 }}>
                <Button
                  size="small"
                  onClick={() => {
                    endorsement.reset();
                    setTarget({ reply, revoke: endorsed != null });
                  }}
                >
                  {endorsed != null ? "Revoke endorsement" : "Endorse this answer"}
                </Button>
              </Box>
            )}
          </Paper>
        );
      })}
      <ForumReasonDialog
        open={!!target}
        title={target?.revoke ? "Revoke endorsement" : "Endorse this answer"}
        confirmLabel={target?.revoke ? "Revoke" : "Endorse"}
        description="The endorsement applies to this exact version of the reply."
        pending={endorsement.isPending}
        error={endorsement.error ? forumErrorMessage(endorsement.error) : null}
        onClose={() => setTarget(null)}
        onConfirm={confirm}
      />
    </Box>
  );
}
