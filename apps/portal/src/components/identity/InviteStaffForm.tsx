/**
 * Invite staff (US-21.2, FR-007). The access picker lists ONLY options the
 * server returned for the inviter's ceiling and the school picker lists only
 * server-authorized leaf schools; with none, sending stays disabled. Expiry is
 * shown from the server response, never a client constant, and the delivery
 * result is neutral (it never says whether an account or address exists).
 */
import { useState, type FormEvent } from "react";
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import type { IdentityInvitationIssued } from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY } from "./identity-copy";
import { useIdentityInstant } from "./identity-format-context";
import { IDENTITY_TARGET_SX, type IdentityViewState } from "./identity-state";
import { IdentityConfirmDialog } from "./IdentityConfirmDialog";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityStateSwitch } from "./IdentityStateSwitch";
import { InvitationLinkPanel } from "./InvitationLinkPanel";
import { IdentityEmpty, IdentityLiveRegion, IdentityOffline } from "./IdentityStates";

export interface InviteOption {
  value: string;
  label: string;
}

export interface InviteStaffData {
  schools: InviteOption[];
  ceilingOptions: InviteOption[];
}

export interface InviteStaffValues {
  organizationId: string;
  contactEmail: string;
  ceilingRef: string;
}

export type InviteStaffResult =
  | { kind: "issued"; issued: IdentityInvitationIssued }
  | { kind: "revoked"; issued: IdentityInvitationIssued }
  | {
      kind: "failed";
      outcome: IdentityOutcome;
      action: "issue" | "revoke" | "reissue";
      issued?: IdentityInvitationIssued;
    };

interface InviteStaffFormProps {
  state: IdentityViewState<InviteStaffData>;
  online: boolean;
  submitting: boolean;
  result: InviteStaffResult | null;
  onSubmit: (values: InviteStaffValues) => void | Promise<boolean>;
  onRevoke: (issued: IdentityInvitationIssued) => void;
  /** INV-SEC-221: replace a pending invitation whose link is no longer shown. */
  onReissue?: (issued: IdentityInvitationIssued) => void;
  onDismissLink?: () => void;
  onRetryLoad?: () => void;
}

const C = IDENTITY_COPY.invite;

export function InviteStaffForm(props: InviteStaffFormProps) {
  const { state, online, onRetryLoad } = props;
  return (
    <Paper component="section" aria-labelledby="identity-invite-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography id="identity-invite-title" variant="h5" component="h1" gutterBottom>
        {C.title}
      </Typography>
      {!online && state.kind !== "offline" ? <IdentityOffline /> : null}
      <IdentityStateSwitch state={state} onRetry={onRetryLoad} emptyMessage={C.noSchools}>
        {(data) => <InviteFields {...props} data={data} />}
      </IdentityStateSwitch>
    </Paper>
  );
}

function InviteFields({
  data,
  online,
  submitting,
  result,
  onSubmit,
  onRevoke,
  onReissue,
  onDismissLink,
}: InviteStaffFormProps & { data: InviteStaffData }) {
  const formatInstant = useIdentityInstant();
  const [organizationId, setOrganizationId] = useState(data.schools[0]?.value ?? "");
  const [contactEmail, setContactEmail] = useState("");
  const [ceilingRef, setCeilingRef] = useState(data.ceilingOptions[0]?.value ?? "");
  const [emailMissing, setEmailMissing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reissueOpen, setReissueOpen] = useState(false);
  const draft = { organizationId, contactEmail, ceilingRef };
  const markSaved = useUnsavedDraft(draft, submitting || (result?.kind === 'failed' && result.outcome.kind === 'indeterminate'));
  const send = async () => {
    const saved = await onSubmit({ ...draft, contactEmail: contactEmail.trim() });
    if (saved === true) markSaved(draft);
  };

  if (data.schools.length === 0) return <IdentityEmpty message={C.noSchools} />;
  const noAccess = data.ceilingOptions.length === 0;
  const canSend = online && !submitting && !noAccess && organizationId !== "" && ceilingRef !== "";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = contactEmail.trim();
    setEmailMissing(trimmed === "");
    if (trimmed === "" || !canSend) return;
    void send();
  };

  const live =
    result?.kind === "issued" ? C.sent : result?.kind === "revoked" ? C.revoked : submitting ? C.sending : "";
  const issued =
    result?.kind === "issued"
      ? result.issued
      : result?.kind === "failed" && result.action !== "issue"
        ? (result.issued ?? null)
        : null;

  return (
    <Box component="form" noValidate onSubmit={handleSubmit} aria-labelledby="identity-invite-title">
      <Stack spacing={2}>
        <TextField
          select
          label={C.school}
          value={organizationId}
          onChange={(e) => setOrganizationId(e.target.value)}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          required
        >
          {data.schools.map((school) => (
            <option key={school.value} value={school.value}>
              {school.label}
            </option>
          ))}
        </TextField>
        <TextField
          label={C.contact}
          type="email"
          autoComplete="off"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.target.value)}
          required
          error={emailMissing}
          helperText={emailMissing ? IDENTITY_COPY.invalid : undefined}
          slotProps={{ htmlInput: { maxLength: 254 } }}
        />
        {noAccess ? (
          <Alert severity="info" role="status">
            {C.noAccess}
          </Alert>
        ) : (
          <TextField
            select
            label={C.access}
            value={ceilingRef}
            onChange={(e) => setCeilingRef(e.target.value)}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            required
          >
            {data.ceilingOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </TextField>
        )}
        {result?.kind === "failed" ? (
          <IdentityOutcomeMessage outcome={result.outcome} onRetry={handleRetry} />
        ) : null}
        <Box>
          <Button type="submit" variant="contained" disabled={!canSend} sx={IDENTITY_TARGET_SX}>
            {submitting ? C.sending : C.submit}
          </Button>
        </Box>
        <IdentityLiveRegion message={live} />
        {issued ? (
          <Stack spacing={1} data-testid="identity-invite-issued">
            <Typography component="p">
              {C.expires} {formatInstant(issued.expires_at)}.
            </Typography>
            <InvitationLinkPanel
              link={issued.setup_link}
              linkShown={issued.link_shown === true}
              onDismiss={onDismissLink ?? (() => undefined)}
            />
            <Stack direction="row" spacing={1}>
              {issued.link_shown !== true && onReissue ? (
                <Button
                  variant="contained"
                  onClick={() => setReissueOpen(true)}
                  disabled={!online || submitting}
                  sx={IDENTITY_TARGET_SX}
                >
                  {C.reissue}
                </Button>
              ) : null}
              <Button
                variant="outlined"
                color="error"
                onClick={() => setConfirmOpen(true)}
                disabled={!online}
                sx={IDENTITY_TARGET_SX}
              >
                {C.revoke}
              </Button>
            </Stack>
          </Stack>
        ) : null}
      </Stack>
      <IdentityConfirmDialog
        open={reissueOpen && issued !== null}
        title={C.reissueConfirmTitle}
        body={C.reissueConfirm}
        confirmLabel={C.reissue}
        cancelLabel={IDENTITY_COPY.relationships.cancel}
        onCancel={() => setReissueOpen(false)}
        onConfirm={() => {
          setReissueOpen(false);
          if (issued) onReissue?.(issued);
        }}
      />
      <IdentityConfirmDialog
        open={confirmOpen && issued !== null}
        title={C.revokeConfirmTitle}
        body={C.revokeConfirm}
        confirmLabel={C.revoke}
        cancelLabel={IDENTITY_COPY.relationships.cancel}
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          if (issued) onRevoke(issued);
        }}
      />
    </Box>
  );

  function handleRetry() {
    if (result?.kind === "failed" && result.action === "revoke") {
      if (result.issued && online) onRevoke(result.issued);
      return;
    }
    if (result?.kind === "failed" && result.action === "reissue") {
      if (result.issued && online) onReissue?.(result.issued);
      return;
    }
    const trimmed = contactEmail.trim();
    if (trimmed !== "" && canSend) void send();
  }
}
