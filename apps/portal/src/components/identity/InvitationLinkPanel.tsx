/**
 * The one-time invitation link (INV-SEC-218, owner ruling O10: email is off,
 * staff hand the link over in person). The link lives in the caller's component
 * state only: this panel never stores it, never puts it in a live region and
 * never logs it. When the server did not return a link (a replay of the same
 * intent) the panel says so instead of inventing one.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";

interface InvitationLinkPanelProps {
  link: string | undefined;
  linkShown: boolean;
  onDismiss: () => void;
}

export function InvitationLinkPanel({ link, linkShown, onDismiss }: InvitationLinkPanelProps) {
  const C = IDENTITY_COPY.invite;
  const [copied, setCopied] = useState(false);
  if (!link || !linkShown) {
    return (
      <Alert severity="info" data-testid="identity-invite-link-gone">
        {C.linkGone}
      </Alert>
    );
  }
  const copy = () => {
    void navigator.clipboard.writeText(link).then(() => setCopied(true));
  };
  return (
    <Stack spacing={1} data-testid="identity-invite-link">
      <Typography component="p">{C.linkShownOnce}</Typography>
      <TextField
        label={C.linkLabel}
        value={link}
        fullWidth
        slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
        onFocus={(e) => e.target.select()}
      />
      <Stack direction="row" spacing={1}>
        <Button variant="contained" onClick={copy} sx={IDENTITY_TARGET_SX}>
          {C.linkCopy}
        </Button>
        <Button variant="outlined" onClick={onDismiss} sx={IDENTITY_TARGET_SX}>
          {C.linkHide}
        </Button>
      </Stack>
      <span role="status" aria-live="polite">
        {copied ? C.linkCopied : ""}
      </span>
    </Stack>
  );
}
