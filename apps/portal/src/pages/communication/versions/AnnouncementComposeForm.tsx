import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  AUDIENCE_REFS,
  UUID_PATTERN,
  newIntentId,
  publishAnnouncement,
  versionsError,
  type AnnouncementVersion,
  type AudienceRef,
  type PublishAnnouncementRequest,
  type VersionsError,
} from "./versionsApi";
import { AudienceSummary, VersionsErrorAlert } from "./versionsShared";

const AUDIENCE_LABEL: Record<AudienceRef, string> = {
  all: "Everyone in my school",
  students: "Students",
  parents: "Parents and guardians",
  teachers: "Teachers",
  staff: "Staff",
  class: "One class",
};

function toIso(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

interface Props {
  onPublished: (version: AnnouncementVersion) => void;
}

/**
 * Compose and publish one ordinary announcement. There is no recipient list,
 * recipient count or priority field: the server derives the audience from the
 * author's school, and a duplicate submit replays one version (same intent id).
 */
export function AnnouncementComposeForm({ onPublished }: Props) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audienceRef, setAudienceRef] = useState<AudienceRef>("all");
  const [classId, setClassId] = useState("");
  const [effectiveAt, setEffectiveAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [intentId, setIntentId] = useState(newIntentId);
  const [error, setError] = useState<VersionsError | null>(null);
  const [result, setResult] = useState<AnnouncementVersion | null>(null);

  const publish = useMutation({
    mutationFn: (request: PublishAnnouncementRequest) => publishAnnouncement(request),
    onSuccess: (version) => {
      setError(null);
      setResult(version);
      setTitle("");
      setContent("");
      setClassId("");
      setEffectiveAt("");
      setExpiresAt("");
      setIntentId(newIntentId());
      onPublished(version);
    },
    onError: (err) => {
      const parsed = versionsError(err, true);
      setError(parsed);
      if (parsed.code === "ANNOUNCEMENT.INTENT.CONFLICT") setIntentId(newIntentId());
    },
  });

  const effectiveIso = toIso(effectiveAt);
  const expiresIso = toIso(expiresAt);
  const classValid = audienceRef !== "class" || UUID_PATTERN.test(classId.trim());
  const scheduleValid =
    effectiveIso !== null &&
    (expiresAt === "" || (expiresIso !== null && expiresIso > effectiveIso));
  const canSubmit =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    classValid &&
    scheduleValid &&
    !publish.isPending;

  const submit = () => {
    if (!canSubmit || effectiveIso === null) return;
    publish.mutate({
      title: title.trim(),
      content: content.trim(),
      audience_ref: audienceRef,
      ...(audienceRef === "class" ? { class_id: classId.trim() } : {}),
      effective_at: effectiveIso,
      ...(expiresIso ? { expires_at: expiresIso } : {}),
      intent_id: intentId,
    });
  };

  return (
    <Paper sx={{ p: 2 }} component="section" aria-labelledby="compose-announcement-title">
      <Typography id="compose-announcement-title" variant="h6" component="h2" gutterBottom>
        Compose announcement
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <TextField
          label="Announcement"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
          multiline
          minRows={4}
          slotProps={{ htmlInput: { maxLength: 20000 } }}
        />
        <TextField
          select
          label="Audience"
          value={audienceRef}
          onChange={(e) => setAudienceRef(e.target.value as AudienceRef)}
          helperText="Your school decides who is included. You cannot add people by list."
        >
          {AUDIENCE_REFS.map((ref) => (
            <MenuItem key={ref} value={ref} sx={{ minHeight: 48 }}>
              {AUDIENCE_LABEL[ref]}
            </MenuItem>
          ))}
        </TextField>
        {audienceRef === "class" && (
          <TextField
            label="Class ID"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            required
            error={classId.length > 0 && !classValid}
            helperText="The class must belong to your school"
          />
        )}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            label="Effective from"
            type="datetime-local"
            value={effectiveAt}
            onChange={(e) => setEffectiveAt(e.target.value)}
            required
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
          <TextField
            label="Expires (optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            error={expiresAt !== "" && !scheduleValid}
            helperText={expiresAt !== "" && !scheduleValid ? "Must be after the effective time" : " "}
            fullWidth
          />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          This is an ordinary announcement. It never carries emergency priority.
        </Typography>
        <Stack direction="row">
          <Button variant="contained" onClick={submit} disabled={!canSubmit} sx={{ minHeight: 48 }}>
            {publish.isPending ? "Publishing..." : "Publish"}
          </Button>
        </Stack>
      </Stack>
      <VersionsErrorAlert error={error} />
      <div aria-live="polite">
        {result && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {result.replayed
              ? `Already published as version ${result.version}. No duplicate was created.`
              : `Published as version ${result.version}.`}{" "}
            Announcement ID: {result.announcement_id}
          </Alert>
        )}
      </div>
      {result && (
        <Stack sx={{ mt: 2 }}>
          <AudienceSummary audience={result.audience} />
        </Stack>
      )}
    </Paper>
  );
}
