import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { COMMS_VERSIONS_ENABLED, UUID_PATTERN, type AnnouncementVersion } from "./versionsApi";
import { AnnouncementComposeForm } from "./AnnouncementComposeForm";
import { AnnouncementHistoryDialog } from "./AnnouncementHistoryDialog";
import { MessageHistoryDialog } from "./MessageHistoryDialog";
import { MessageRetractDialog } from "./MessageRetractDialog";

type OpenDialog = "announcement" | "message-history" | "message-retract" | null;

interface Props {
  /** Presentation gate only; the backend stays the authority (LB-07-COMMS). */
  enabled?: boolean;
}

/**
 * Announcements and messages (when enabled): compose and publish, correction,
 * withdraw and republish with edit history, and message edit history and
 * retraction. Deny by default: with the flag off no action is rendered.
 */
export function AnnouncementVersionsScreen({ enabled = false }: Props) {
  const [announcementId, setAnnouncementId] = useState("");
  const [messageId, setMessageId] = useState("");
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const announcementButton = useRef<HTMLButtonElement | null>(null);
  const historyButton = useRef<HTMLButtonElement | null>(null);
  const retractButton = useRef<HTMLButtonElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (dialog !== null) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      lastTrigger.current?.focus();
    }
  }, [dialog]);

  const openDialog = (next: Exclude<OpenDialog, null>, trigger: HTMLButtonElement | null) => {
    lastTrigger.current = trigger;
    setDialog(next);
  };

  const onPublished = (version: AnnouncementVersion) => setAnnouncementId(version.announcement_id);

  const announcementValid = UUID_PATTERN.test(announcementId.trim());
  const messageValid = UUID_PATTERN.test(messageId.trim());

  return (
    <Box sx={{ p: 3 }} component="main" aria-labelledby="announcement-versions-title">
      <Typography id="announcement-versions-title" variant="h4" component="h1" gutterBottom>
        Announcements and messages
      </Typography>
      {!enabled ? (
        <Alert severity="info" role="status">
          Announcements and message editing are not enabled for your school.
        </Alert>
      ) : (
        <Stack spacing={3}>
          <AnnouncementComposeForm onPublished={onPublished} />

          <Paper sx={{ p: 2 }} component="section" aria-labelledby="announcement-lookup-title">
            <Typography id="announcement-lookup-title" variant="h6" component="h2" gutterBottom>
              Announcement history, corrections and withdrawal
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="flex-start">
              <TextField
                label="Announcement ID"
                value={announcementId}
                onChange={(e) => setAnnouncementId(e.target.value)}
                error={announcementId.length > 0 && !announcementValid}
                helperText={announcementId.length > 0 && !announcementValid ? "Enter a valid ID" : " "}
                fullWidth
              />
              <Button
                ref={announcementButton}
                variant="outlined"
                disabled={!announcementValid}
                onClick={() => openDialog("announcement", announcementButton.current)}
                sx={{ minHeight: 48, flexShrink: 0 }}
              >
                Open history
              </Button>
            </Stack>
          </Paper>

          <Paper sx={{ p: 2 }} component="section" aria-labelledby="message-lookup-title">
            <Typography id="message-lookup-title" variant="h6" component="h2" gutterBottom>
              Your message: edit history and retraction
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="flex-start">
              <TextField
                label="Message ID"
                value={messageId}
                onChange={(e) => setMessageId(e.target.value)}
                error={messageId.length > 0 && !messageValid}
                helperText={messageId.length > 0 && !messageValid ? "Enter a valid ID" : " "}
                fullWidth
              />
              <Button
                ref={historyButton}
                variant="outlined"
                disabled={!messageValid}
                onClick={() => openDialog("message-history", historyButton.current)}
                sx={{ minHeight: 48, flexShrink: 0 }}
              >
                Edit history
              </Button>
              <Button
                ref={retractButton}
                variant="outlined"
                color="error"
                disabled={!messageValid}
                onClick={() => openDialog("message-retract", retractButton.current)}
                sx={{ minHeight: 48, flexShrink: 0 }}
              >
                Retract
              </Button>
            </Stack>
          </Paper>

          <AnnouncementHistoryDialog
            open={dialog === "announcement"}
            announcementId={announcementId.trim()}
            onClose={() => setDialog(null)}
          />
          <MessageHistoryDialog
            open={dialog === "message-history"}
            messageId={messageId.trim()}
            onClose={() => setDialog(null)}
          />
          <MessageRetractDialog
            open={dialog === "message-retract"}
            messageId={messageId.trim()}
            onClose={() => setDialog(null)}
          />
        </Stack>
      )}
    </Box>
  );
}

/** Routed page: the presentation flag defaults off (deny by default). */
export default function AnnouncementVersionsPage() {
  return <AnnouncementVersionsScreen enabled={COMMS_VERSIONS_ENABLED} />;
}
