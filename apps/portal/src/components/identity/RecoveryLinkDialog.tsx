/**
 * Create a one-time password-reset link for a member of the school (INV-SEC-220,
 * owner ruling O10: email is off, staff hand the link over in person). The link
 * lives in this component's state only: it is never stored, cached or logged,
 * and closing the dialog drops it. A repeated click is a new intent, which
 * replaces the previous link; an unanswered request is retried under the SAME
 * intent (FR-003, FR-006) and the server then shows no second link.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { useMutation } from "@tanstack/react-query";
import { createIdentityRecoveryLink } from "@/lib/api/identity/identity-links-api";
import type { IdentityRecoveryLinkIssued } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError, type IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_MUTATION_OPTIONS, IDENTITY_TARGET_SX, useIdentityIntent } from "./identity-state";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { InvitationLinkPanel } from "./InvitationLinkPanel";

export interface RecoveryLinkTarget {
  id: string;
  name: string;
}

interface RecoveryLinkDialogProps {
  open: boolean;
  target: RecoveryLinkTarget | null;
  online: boolean;
  onClose: () => void;
}

const C = IDENTITY_COPY.recovery;

export function RecoveryLinkDialog({ open, target, online, onClose }: RecoveryLinkDialogProps) {
  return (
    <Dialog open={open && target !== null} onClose={onClose} fullWidth maxWidth="sm">
      {/* Keyed by account: closing or switching the account drops the link. */}
      {open && target ? (
        <RecoveryLinkBody key={target.id} target={target} online={online} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}

type Result =
  | { kind: "issued"; issued: IdentityRecoveryLinkIssued }
  | { kind: "failed"; outcome: IdentityOutcome };

function RecoveryLinkBody({
  target,
  online,
  onClose,
}: {
  target: RecoveryLinkTarget;
  online: boolean;
  onClose: () => void;
}) {
  const intent = useIdentityIntent();
  const [result, setResult] = useState<Result | null>(null);

  const create = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    // gcTime only removes unused mutations. Never return the link-bearing
    // response to React Query, even while this dialog is mounted.
    gcTime: 0,
    mutationFn: async () => {
      const issued = await createIdentityRecoveryLink(target.id, { intent_id: intent.current() });
      setResult({ kind: "issued", issued });
    },
    onSuccess: () => intent.rotate(),
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") intent.rotate();
      setResult({ kind: "failed", outcome });
    },
  });

  const issued = result?.kind === "issued" ? result.issued : null;
  const dismissLink = () =>
    setResult((current) =>
      current?.kind === "issued"
        ? {
            kind: "issued",
            issued: { ...current.issued, recovery_link: undefined, link_shown: false },
          }
        : current
    );

  return (
    <>
      <DialogTitle>
        {C.title}: {target.name}
      </DialogTitle>
      <DialogContent>
        <Typography component="p" sx={{ mb: 2 }}>
          {C.intro}
        </Typography>
        {issued ? (
          <InvitationLinkPanel
            link={issued.recovery_link}
            linkShown={issued.link_shown}
            onDismiss={dismissLink}
            words={C}
          />
        ) : null}
        {result?.kind === "failed" ? (
          <RecoveryFailure outcome={result.outcome} onRetry={() => create.mutate()} />
        ) : null}
        <span role="status" aria-live="polite">
          {issued?.link_shown ? C.created : create.isPending ? C.creating : ""}
        </span>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={IDENTITY_TARGET_SX}>
          {C.close}
        </Button>
        <Button
          variant="contained"
          onClick={() => create.mutate()}
          disabled={!online || create.isPending}
          sx={IDENTITY_TARGET_SX}
        >
          {create.isPending ? C.creating : C.create}
        </Button>
      </DialogActions>
    </>
  );
}

/** The cap names the account, not an invitation, so it has this screen's own words. */
function RecoveryFailure({ outcome, onRetry }: { outcome: IdentityOutcome; onRetry: () => void }) {
  if (outcome.kind === "quota") {
    return (
      <Alert severity="warning" role="alert">
        {C.quota}
      </Alert>
    );
  }
  return <IdentityOutcomeMessage outcome={outcome} onRetry={onRetry} />;
}
