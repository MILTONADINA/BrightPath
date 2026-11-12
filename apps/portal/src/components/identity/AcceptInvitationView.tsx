/**
 * Accept invitation (US-21.3, FR-019, FR-026, FR-007). One generic refusal
 * for expired, revoked, replayed, wrong-account, malformed and unknown links;
 * it is announced in an always-mounted live region and never says why. An
 * unanswered request is a recoverable pending state retried under the same
 * intent, never reported as success or failure.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";
import { IdentityLiveRegion, IdentityOffline, IdentityUnavailable } from "./IdentityStates";

export type AcceptInvitationState =
  | "ready"
  | "submitting"
  | "pending"
  | "accepted"
  | "refused"
  | "quota"
  | "signin"
  | "unavailable";

interface AcceptInvitationViewProps {
  state: AcceptInvitationState;
  online: boolean;
  onAccept: () => void;
  onContinue: () => void;
}

const C = IDENTITY_COPY.accept;

function liveMessage(state: AcceptInvitationState): string {
  switch (state) {
    case "refused":
      return IDENTITY_COPY.invitationRefused;
    case "quota":
      return IDENTITY_COPY.invite.quota;
    case "pending":
    case "submitting":
      return C.pending;
    case "accepted":
      return C.accepted;
    case "signin":
      return IDENTITY_COPY.reauth;
    default:
      return "";
  }
}

function liveTone(state: AcceptInvitationState): "error" | "warning" | "success" | undefined {
  if (state === "refused") return "error";
  if (state === "quota" || state === "pending" || state === "signin") return "warning";
  if (state === "accepted") return "success";
  return undefined;
}

export function AcceptInvitationView({ state, online, onAccept, onContinue }: AcceptInvitationViewProps) {
  const actionable = state === "ready" || state === "submitting" || state === "pending" || state === "signin";
  const canAct = online && (state === "ready" || state === "pending" || state === "signin");
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
      <Paper
        component="main"
        aria-labelledby="identity-accept-title"
        sx={{ width: "100%", maxWidth: 560, p: { xs: 2, sm: 4 } }}
      >
        <Stack spacing={2}>
          <Typography id="identity-accept-title" variant="h5" component="h1">
            {C.title}
          </Typography>
          {!online ? <IdentityOffline /> : null}
          {state === "unavailable" ? <IdentityUnavailable onRetry={online ? onAccept : undefined} /> : null}
          {state === "ready" || state === "submitting" || state === "pending" ? (
            <Typography component="p">{C.intro}</Typography>
          ) : null}
          <IdentityLiveRegion message={liveMessage(state)} tone={liveTone(state)} />
          {state === "accepted" ? (
            <Box>
              <Button variant="contained" onClick={onContinue} sx={IDENTITY_TARGET_SX}>
                {C.continue}
              </Button>
            </Box>
          ) : null}
          {actionable ? (
            <Box>
              <Button
                variant="contained"
                onClick={onAccept}
                disabled={!canAct}
                aria-busy={state === "submitting"}
                sx={IDENTITY_TARGET_SX}
              >
                {state === "pending" || state === "signin" ? IDENTITY_COPY.retry : C.submit}
              </Button>
            </Box>
          ) : null}
        </Stack>
      </Paper>
    </Box>
  );
}
