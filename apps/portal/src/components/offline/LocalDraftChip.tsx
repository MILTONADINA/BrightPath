import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import type { CustodyDraftStatus } from "./useCustodyDraft";

/**
 * "Saved on this device only" chip for an approved portal draft (feature 27
 * FR-007, US-27.2, Screen Requirements; BP-PORTAL-OFFLINE-BOUNDARY-001).
 *
 * Shown in the form header, not a hidden menu. Discard is local only. Submit
 * is enabled only while online and calls the caller's online BFF action; the
 * chip never submits on reconnect and never replays anything. For a workflow
 * without a custody approval (every workflow in release 1, O-27-2) it shows
 * the denied notice instead, and after sign-out the purged notice. State is
 * always stated in text, never by colour alone.
 */

export interface LocalDraftChipProps {
  /** Status from useCustodyDraft. */
  readonly status: CustodyDraftStatus;
  /** Local-only discard. */
  readonly onDiscard: () => void;
  /** New online action through the BFF (for example useCustodyDraft().submit bound to an API call). */
  readonly onSubmit: () => Promise<unknown>;
  /** Overrides the browser connectivity reading (tests, storybook). */
  readonly online?: boolean;
  readonly submitting?: boolean;
}

export function LocalDraftChip({ status, onDiscard, onSubmit, online, submitting = false }: LocalDraftChipProps) {
  const { t } = useTranslation();
  const browserOnline = useOnlineStatus();
  const isOnline = online ?? browserOnline;
  const hintId = useId();
  const [busy, setBusy] = useState(false);

  if (status === "denied") {
    return (
      <Alert severity="info" role="status" aria-live="polite" data-testid="local-draft-denied">
        {t("offlineBoundary.localDraft.denied")}
      </Alert>
    );
  }
  if (status === "purged") {
    return (
      <Alert severity="info" role="status" aria-live="polite" data-testid="local-draft-purged">
        {t("offlineBoundary.localDraft.purged")}
      </Alert>
    );
  }
  if (status === "error") {
    return (
      <Alert severity="warning" role="status" aria-live="polite" data-testid="local-draft-error">
        {t("offlineBoundary.localDraft.notSaved")}
      </Alert>
    );
  }
  if (status !== "saved") return null;

  const working = busy || submitting;
  const submitDisabled = !isOnline || working;

  const handleSubmit = async () => {
    if (submitDisabled) return;
    setBusy(true);
    try {
      await onSubmit();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={1} data-testid="local-draft-chip">
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Chip
          icon={<PhoneAndroidIcon fontSize="small" />}
          label={t("offlineBoundary.localDraft.label")}
          variant="outlined"
          aria-describedby={hintId}
        />
        <Button variant="text" color="inherit" onClick={onDiscard} disabled={working} sx={{ minHeight: 44 }}>
          {t("offlineBoundary.localDraft.discard")}
        </Button>
        <Button
          variant="contained"
          onClick={() => void handleSubmit()}
          disabled={submitDisabled}
          aria-describedby={hintId}
          sx={{ minHeight: 44 }}
        >
          {t("offlineBoundary.localDraft.submit")}
        </Button>
      </Stack>
      <Typography id={hintId} variant="body2" color="text.secondary" role="status" aria-live="polite">
        {isOnline ? t("offlineBoundary.localDraft.hint") : t("offlineBoundary.localDraft.needsConnection")}
      </Typography>
    </Stack>
  );
}
