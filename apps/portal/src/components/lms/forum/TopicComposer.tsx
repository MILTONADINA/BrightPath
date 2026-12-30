/**
 * Topic and reply composers (FR-002/FR-003). They send only the title and the
 * allowlist document: author, audience and relationship version are derived
 * by the server and are never part of the request.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  useCreateLmsReply,
  useCreateLmsTopic,
  useForumIntent,
} from "@/hooks/queries/useLmsForumModel";
import { forumErrorMessage } from "./forumErrors";
import { RichTextEditor } from "./RichTextEditor";
import { useForumDoc } from "./RichTextEditor.helpers";

export interface TopicComposerProps {
  forumId: string;
  onCreated: (topicId: string) => void;
}

export function TopicComposer({ forumId, onCreated }: TopicComposerProps) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [intentId, resetIntent] = useForumIntent();
  const create = useCreateLmsTopic();
  const { doc, problem } = useForumDoc(text);
  const canSubmit = !!title.trim() && !problem && !create.isPending;

  const submit = () => {
    if (!canSubmit) return;
    create.mutate(
      { forumId, title: title.trim(), body: doc, intentId },
      {
        onSuccess: (topic) => {
          resetIntent();
          setTitle("");
          setText("");
          onCreated(topic.id);
        },
      },
    );
  };

  return (
    <Paper component="section" variant="outlined" aria-labelledby="new-topic-heading" sx={{ p: 2 }}>
      <Typography id="new-topic-heading" component="h2" variant="h6" sx={{ mb: 2 }}>
        Start a topic
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <TextField
          label="Topic title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 300 } }}
        />
        <RichTextEditor id="new-topic-body" label="Topic text" value={text} onChange={setText} />
        {text && problem && (
          <Typography variant="caption" color="error">
            {problem}
          </Typography>
        )}
        {create.error && (
          <Alert severity="error" role="alert">
            {forumErrorMessage(create.error)}
          </Alert>
        )}
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="contained" onClick={submit} disabled={!canSubmit}>
            {create.isPending ? "Posting…" : "Post topic"}
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

export interface ReplyComposerProps {
  topicId: string;
  onPosted?: () => void;
}

export function ReplyComposer({ topicId, onPosted }: ReplyComposerProps) {
  const [text, setText] = useState("");
  const [intentId, resetIntent] = useForumIntent();
  const create = useCreateLmsReply();
  const { doc, problem } = useForumDoc(text);
  const canSubmit = !problem && !create.isPending;

  const submit = () => {
    if (!canSubmit) return;
    create.mutate(
      { topicId, body: doc, intentId },
      {
        onSuccess: () => {
          resetIntent();
          setText("");
          onPosted?.();
        },
      },
    );
  };

  return (
    <Paper component="section" variant="outlined" aria-labelledby="reply-heading" sx={{ p: 2 }}>
      <Typography id="reply-heading" component="h3" variant="subtitle1" sx={{ mb: 1 }}>
        Add a reply
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <RichTextEditor id="reply-body" label="Reply text" value={text} onChange={setText} />
        {create.error && (
          <Alert severity="error" role="alert">
            {forumErrorMessage(create.error)}
          </Alert>
        )}
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="contained" onClick={submit} disabled={!canSubmit}>
            {create.isPending ? "Posting…" : "Post reply"}
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}
