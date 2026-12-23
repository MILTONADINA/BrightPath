import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  STALE_BASE_CODES,
  correctAnnouncement,
  fetchAnnouncementVersions,
  newIntentId,
  republishAnnouncement,
  versionsError,
  withdrawAnnouncement,
  type AnnouncementVersion,
  type VersionsError,
} from "./versionsApi";
import { AudienceSummary, VersionsErrorAlert } from "./versionsShared";
import { formatTime } from "./versionsShared.helpers";

type Action = "correct" | "withdraw" | "republish";

const KIND_LABEL: Record<string, string> = {
  PUBLISH: "Published",
  CORRECTION: "Corrected",
  WITHDRAWAL: "Withdrawn",
  REPUBLISH: "Republished",
};

interface Props {
  open: boolean;
  announcementId: string;
  onClose: () => void;
}

/**
 * Edit history (newest first) plus correction, withdraw and republish. Every
 * change names the version it was based on; if someone changed the
 * announcement first the backend rejects it as a stale base and nothing is
 * saved. One intent id per pending action makes a retry replay, not repeat.
 */
export function AnnouncementHistoryDialog({ open, announcementId, onClose }: Props) {
  const [pending, setPending] = useState<Action | null>(null);
  const [draft, setDraft] = useState({ title: "", content: "" });
  const [error, setError] = useState<VersionsError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const intents = useRef<Partial<Record<Action, string>>>({});

  const history = useInfiniteQuery({
    queryKey: ["communication", "announcement-versions", announcementId],
    queryFn: ({ pageParam }) => fetchAnnouncementVersions(announcementId, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_before_version ?? undefined,
    enabled: open && announcementId.length > 0,
    retry: false,
  });

  useEffect(() => {
    if (!open) {
      setPending(null);
      setError(null);
      setNotice(null);
      intents.current = {};
    }
  }, [open]);

  const versions = history.data?.pages.flatMap((p) => p.data) ?? [];
  const current: AnnouncementVersion | undefined = versions[0];
  const withdrawn = current?.kind === "WITHDRAWAL";

  const intentFor = (action: Action): string => {
    intents.current[action] ??= newIntentId();
    return intents.current[action] as string;
  };

  const change = useMutation({
    mutationFn: (action: Action) => {
      if (!current) throw new Error("No current version");
      const base = { base_version: current.version, intent_id: intentFor(action) };
      if (action === "withdraw") return withdrawAnnouncement(announcementId, base);
      if (action === "republish") return republishAnnouncement(announcementId, base);
      const title = draft.title.trim();
      return correctAnnouncement(announcementId, {
        ...base,
        content: draft.content.trim(),
        ...(title && title !== current.title ? { title } : {}),
      });
    },
    onSuccess: (version, action) => {
      intents.current = {};
      setPending(null);
      setError(null);
      const verb = action === "withdraw" ? "Withdrawn" : action === "republish" ? "Republished" : "Corrected";
      setNotice(
        version.replayed
          ? `Already saved as version ${version.version}. Nothing was repeated.`
          : `${verb}. This is now version ${version.version}.`,
      );
      void history.refetch();
    },
    onError: (err) => {
      const parsed = versionsError(err, true);
      setError(parsed);
      if (parsed.code && (STALE_BASE_CODES.has(parsed.code) || parsed.code.endsWith("INTENT.CONFLICT"))) {
        intents.current = {};
      }
    },
  });

  const startCorrection = () => {
    if (!current) return;
    setDraft({ title: current.title, content: current.content });
    setError(null);
    setNotice(null);
    setPending("correct");
  };

  const reload = () => {
    setError(null);
    setPending(null);
    intents.current = {};
    void history.refetch();
  };

  const stale = !!error?.code && STALE_BASE_CODES.has(error.code);
  const busy = change.isPending;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="announcement-history-title"
    >
      <DialogTitle id="announcement-history-title">Announcement history</DialogTitle>
      <DialogContent>
        {history.isLoading && <CircularProgress aria-label="Loading history" />}
        {history.isError && <VersionsErrorAlert error={versionsError(history.error)} />}
        {current && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            <Typography variant="subtitle1" component="h3">
              Current: version {current.version} ({KIND_LABEL[current.kind] ?? current.kind})
            </Typography>
            <AudienceSummary audience={current.audience} />
          </Stack>
        )}
        <div aria-live="polite">{notice && <Alert severity="success">{notice}</Alert>}</div>

        {pending === "correct" && current && (
          <Stack spacing={2} sx={{ my: 2 }} role="group" aria-label="Correction">
            <Typography variant="body2">
              Correcting version {current.version}. The earlier versions stay in the history.
            </Typography>
            <TextField
              label="Title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <TextField
              label="Corrected announcement"
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              multiline
              minRows={4}
              required
              slotProps={{ htmlInput: { maxLength: 20000 } }}
              autoFocus
            />
          </Stack>
        )}
        {pending === "withdraw" && (
          <Alert severity="warning" sx={{ my: 2 }}>
            Withdrawing hides this announcement from now on. People who already read it still have
            what they read. You can republish it later.
          </Alert>
        )}

        <VersionsErrorAlert error={error} />
        {stale && (
          <Button onClick={reload} sx={{ mt: 1, minHeight: 48 }}>
            Reload history
          </Button>
        )}

        <Divider sx={{ my: 2 }} />
        <List aria-label="Versions, newest first">
          {versions.map((v) => (
            <ListItem key={v.version} divider sx={{ display: "block" }}>
              <Typography variant="subtitle2" component="p">
                Version {v.version}: {KIND_LABEL[v.kind] ?? v.kind} on {formatTime(v.created_at)}
              </Typography>
              <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>
                {v.title}
              </Typography>
              <Typography variant="body2" component="p" sx={{ whiteSpace: "pre-wrap" }}>
                {v.content}
              </Typography>
              <Typography variant="caption" component="p" color="text.secondary">
                Effective {formatTime(v.effective_at)}; expires {formatTime(v.expires_at)}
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
        {pending === null && current && !withdrawn && (
          <>
            <Button onClick={startCorrection} sx={{ minHeight: 48 }}>
              Correct
            </Button>
            <Button color="error" onClick={() => setPending("withdraw")} sx={{ minHeight: 48 }}>
              Withdraw
            </Button>
          </>
        )}
        {pending === null && current && withdrawn && (
          <Button onClick={() => change.mutate("republish")} disabled={busy} sx={{ minHeight: 48 }}>
            Republish
          </Button>
        )}
        {pending !== null && (
          <>
            <Button onClick={() => setPending(null)} disabled={busy} sx={{ minHeight: 48 }}>
              Back
            </Button>
            <Button
              variant="contained"
              color={pending === "withdraw" ? "error" : "primary"}
              disabled={busy || (pending === "correct" && draft.content.trim().length === 0)}
              onClick={() => change.mutate(pending)}
              sx={{ minHeight: 48 }}
            >
              {busy ? "Saving..." : pending === "withdraw" ? "Confirm withdraw" : "Save correction"}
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
