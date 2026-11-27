/**
 * Feature 42 Screen Requirements "Sessions" (FR-011, FR-018, US-42.5): list of
 * this principal's sessions with device class and coarse time only, plus
 * "Sign out this device" and "Sign out everywhere". MUI v7 only.
 *
 * Never renders an IP address, user agent, session id, revoke reference or
 * token: rows come from the allowlisted projection in bff-sessions-client.ts.
 * When BP-SESSION-LIST-001 is disabled (V1) the list shows a "not available"
 * state while "Sign out everywhere" stays usable.
 */
import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import ComputerIcon from "@mui/icons-material/Computer";
import DevicesOtherIcon from "@mui/icons-material/DevicesOther";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import TabletIcon from "@mui/icons-material/Tablet";
import { format } from "date-fns";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";
import {
  getBffSessionsClient,
  type BffDeviceClass,
  type BffSessionItem,
  type BffSessionSurface,
  type BffSessionsClient,
} from "@/lib/web-session/bff-sessions-client";
import { SESSIONS_COPY, useBffSessions } from "./use-bff-sessions";

const DEVICE_LABEL: Record<BffDeviceClass, string> = {
  desktop: "Computer",
  mobile: "Phone",
  tablet: "Tablet",
  unknown: "Unknown device",
};

const DEVICE_ICON: Record<BffDeviceClass, typeof ComputerIcon> = {
  desktop: ComputerIcon,
  mobile: SmartphoneIcon,
  tablet: TabletIcon,
  unknown: DevicesOtherIcon,
};

const SURFACE_LABEL: Record<BffSessionSurface, string | null> = {
  web: "Web portal",
  native: "BrightPath app",
  unknown: null,
};

/** Coarse, hour-granular wording; minutes are never shown. */
export function coarseLastActive(hour: Date | null): string {
  if (!hour) return "Last active time unknown";
  return `Last active around ${format(hour, "HH")}:00, ${format(hour, "d MMM yyyy")}`;
}

type Pending = { kind: "one"; item: BffSessionItem } | { kind: "all" } | null;

export interface BffSessionsPanelProps {
  /** Test seam; defaults to the portal-wide client. */
  client?: BffSessionsClient;
  /** Called from the ended state; defaults to the sign-in page. */
  onSignIn?: () => void;
}

const BUTTON_SX = { minHeight: 48, textTransform: "none", fontWeight: 600 } as const;

export function BffSessionsPanel({ client, onSignIn }: BffSessionsPanelProps) {
  const sessionsClient = useMemo(() => client ?? getBffSessionsClient(), [client]);
  const state = useBffSessions(sessionsClient);
  const [pending, setPending] = useState<Pending>(null);

  const goToSignIn = onSignIn ?? (() => globalThis.location?.assign("/auth"));

  if (state.ended) {
    return (
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          {state.ended === "unconfirmed" ? BFF_COPY.signOutUnconfirmed : BFF_COPY.reauth}
        </Alert>
        <Button variant="contained" onClick={goToSignIn} sx={BUTTON_SX}>
          Go to sign in
        </Button>
      </Paper>
    );
  }

  const confirm = () => {
    const target = pending;
    setPending(null);
    if (!target) return;
    if (target.kind === "all") void state.revokeAll();
    else void state.revokeOne(target.item);
  };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }} aria-busy={state.busy !== null}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="h6" component="h2">
            Your sessions
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Devices signed in to your account. Only the device type and an approximate time are shown.
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="error"
          onClick={() => setPending({ kind: "all" })}
          disabled={state.busy !== null}
          sx={BUTTON_SX}
        >
          {state.busy === "all" ? "Signing out…" : "Sign out everywhere"}
        </Button>
      </Box>

      {state.message && (
        <Alert
          severity={state.message.severity}
          role={state.message.severity === "error" ? "alert" : "status"}
          onClose={state.dismissMessage}
          sx={{ mb: 2 }}
        >
          {state.message.text}
        </Alert>
      )}

      {state.phase === "loading" && (
        <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 3 }}>
          <CircularProgress size={24} />
          <Typography variant="body2">Loading sessions…</Typography>
        </Box>
      )}

      {state.phase === "disabled" && (
        <Alert severity="info" role="status" data-testid="bff-sessions-not-available">
          {state.listMessage}
        </Alert>
      )}

      {state.phase === "error" && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" onClick={state.reload} sx={BUTTON_SX}>
              Retry
            </Button>
          }
        >
          {state.listMessage}
        </Alert>
      )}

      {state.phase === "ready" && state.items.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
          {SESSIONS_COPY.empty}
        </Typography>
      )}

      {state.phase === "ready" && state.items.length > 0 && (
        <List disablePadding aria-label="Your sessions">
          {state.items.map((item) => {
            const Icon = DEVICE_ICON[item.deviceClass];
            const surface = SURFACE_LABEL[item.surface];
            return (
              <ListItem
                key={item.revokeRef}
                divider
                sx={{ display: "flex", flexWrap: "wrap", gap: 2, py: 1.5, px: 0 }}
              >
                <Icon aria-hidden sx={{ color: "text.secondary" }} />
                <Box sx={{ flex: 1, minWidth: 180 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>
                      {DEVICE_LABEL[item.deviceClass]}
                    </Typography>
                    {surface && (
                      <Typography variant="body2" color="text.secondary">
                        {surface}
                      </Typography>
                    )}
                    {item.current && <Chip size="small" color="primary" label="This device" />}
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {coarseLastActive(item.lastActiveHour)}
                  </Typography>
                </Box>
                <Button
                  variant="outlined"
                  color={item.current ? "warning" : "primary"}
                  onClick={() => setPending({ kind: "one", item })}
                  disabled={state.busy !== null}
                  sx={BUTTON_SX}
                >
                  Sign out this device
                </Button>
              </ListItem>
            );
          })}
        </List>
      )}

      {state.phase === "ready" && state.nextCursor && (
        <Button onClick={state.loadMore} disabled={state.loadingMore} sx={{ ...BUTTON_SX, mt: 2 }}>
          {state.loadingMore ? "Loading…" : "Show more sessions"}
        </Button>
      )}

      <Dialog open={pending !== null} onClose={() => setPending(null)} aria-labelledby="bff-sessions-confirm-title">
        <DialogTitle id="bff-sessions-confirm-title">
          {pending?.kind === "all" ? "Sign out everywhere?" : "Sign out this device?"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {pending?.kind === "all"
              ? "Every device, including this one, will be signed out. You will need to sign in again."
              : pending?.kind === "one" && pending.item.current
                ? "This is the device you are using. You will be signed out and need to sign in again."
                : "That device will be signed out at its next action."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)} sx={BUTTON_SX}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={confirm} sx={BUTTON_SX}>
            {pending?.kind === "all" ? "Yes, sign out everywhere" : "Yes, sign out"}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

export default BffSessionsPanel;
