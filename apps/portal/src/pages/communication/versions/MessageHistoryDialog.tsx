import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  STALE_BASE_CODES,
  editMessage,
  fetchMessageVersions,
  newIntentId,
  versionsError,
  type MessageVersion,
  type VersionsError,
} from "./versionsApi";
import { VersionsErrorAlert } from "./versionsShared";
import { formatTime } from "./versionsShared.helpers";

const KIND_LABEL: Record<string, string> = {
  ORIGINAL: "Original",
  EDIT: "Edited",
  RETRACTION: "Retracted",
};

interface Props {
  open: boolean;
  messageId: string;
  onClose: () => void;
}

/**
 * Message edit history visible to the caller, plus an edit that names its
 * base version. An edit never adds recipients or replaces attachments (there
 * is no such field); a stale base is rejected with nothing saved.
 */
export function MessageHistoryDialog({ open, messageId, onClose }: Props) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<VersionsError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const intent = useRef<string | null>(null);

  const history = useInfiniteQuery({
    queryKey: ["communication", "message-versions", messageId],
    queryFn: ({ pageParam }) => fetchMessageVersions(messageId, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_before_version ?? undefined,
    enabled: open && messageId.length > 0,
    retry: false,
  });

  useEffect(() => {
    if (!open) {
      setEditing(false);
      setError(null);
      setNotice(null);
      intent.current = null;
    }
  }, [open]);

  const versions = history.data?.pages.flatMap((p) => p.data) ?? [];
  const current: MessageVersion | undefined = versions[0];
  const retracted = current?.kind === "RETRACTION";

  const edit = useMutation({
    mutationFn: () => {
      if (!current) throw new Error("No current version");
      intent.current ??= newIntentId();
      return editMessage(messageId, {
        body: body.trim(),
        base_version: current.version,
        intent_id: intent.current,
      });
    },
    onSuccess: (version) => {
      intent.current = null;
      setEditing(false);
      setError(null);
      setNotice(
        version.replayed
          ? `Already saved as version ${version.version}. Nothing was repeated.`
          : `Edited. This is now version ${version.version}.`,
      );
      void history.refetch();
    },
    onError: (err) => {
      const parsed = versionsError(err, true);
      setError(parsed);
      if (parsed.code && (STALE_BASE_CODES.has(parsed.code) || parsed.code === "MESSAGE.INTENT.CONFLICT")) {
        intent.current = null;
      }
    },
  });

  const startEdit = () => {
    setBody(current?.content ?? "");
    setError(null);
    setNotice(null);
    setEditing(true);
  };

  const reload = () => {
    setError(null);
    setEditing(false);
    intent.current = null;
    void history.refetch();
  };

  const stale = !!error?.code && STALE_BASE_CODES.has(error.code);
  const busy = edit.isPending;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="message-history-title"
    >
      <DialogTitle id="message-history-title">Message history</DialogTitle>
      <DialogContent>
        {history.isLoading && <CircularProgress aria-label="Loading history" />}
        {history.isError && <VersionsErrorAlert error={versionsError(history.error)} />}
        <div aria-live="polite">{notice && <Alert severity="success">{notice}</Alert>}</div>
        {editing && current && (
          <Stack spacing={1} sx={{ my: 2 }}>
            <Typography variant="body2">
              Editing version {current.version}. Earlier versions stay in the history and the
              recipients do not change.
            </Typography>
            <TextField
              label="Edited message"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              multiline
              minRows={3}
              required
              autoFocus
              slotProps={{ htmlInput: { maxLength: 10000 } }}
            />
          </Stack>
        )}
        <VersionsErrorAlert error={error} />
        {stale && (
          <Button onClick={reload} sx={{ mt: 1, minHeight: 48 }}>
            Reload history
          </Button>
        )}
        <List aria-label="Versions, newest first">
          {versions.map((v) => (
            <ListItem key={v.version} divider sx={{ display: "block" }}>
              <Typography variant="subtitle2" component="p">
                Version {v.version}: {KIND_LABEL[v.kind] ?? v.kind} on {formatTime(v.created_at)}
              </Typography>
              <Typography variant="body2" component="p" sx={{ whiteSpace: "pre-wrap" }}>
                {v.content ?? "This message was retracted."}
              </Typography>
              <Typography variant="caption" component="p" color="text.secondary">
                Recipients: {v.audience_size}; attachments kept: {v.attachments_retained}
              </Typography>
            </ListItem>
          ))}
        </List>
        {history.hasNextPage && (
          <Button
            onClick={() => void history.fetchNextPage()}
            disabled={history.isFetchingNextPage}
            sx={{ minHeight: 48 }}
          >
            Load older versions
          </Button>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        {!editing && current && !retracted && (
          <Button onClick={startEdit} sx={{ minHeight: 48 }}>
            Edit
          </Button>
        )}
        {editing && (
          <>
            <Button onClick={() => setEditing(false)} disabled={busy} sx={{ minHeight: 48 }}>
              Back
            </Button>
            <Button
              variant="contained"
              onClick={() => edit.mutate()}
              disabled={busy || body.trim().length === 0}
              sx={{ minHeight: 48 }}
            >
              {busy ? "Saving..." : "Save edit"}
            </Button>
          </>
        )}
        <Button onClick={onClose} disabled={busy} sx={{ minHeight: 48 }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
