/**
 * US-58.2 handover card. Shows exactly one of the five spec states
 * (Reserved, Awaiting acknowledgement, Acknowledged, Expired, Conflict) from
 * the server's reservation/handover rows. Acknowledgement itself belongs to
 * the named recipient on the native app; the portal never acknowledges on
 * someone's behalf.
 */
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import type { AsjHandover, AsjReservation } from "@/lib/api/asset-journeys";

export type HandoverDisplayState =
  | "Reserved"
  | "Awaiting acknowledgement"
  | "Acknowledged"
  | "Expired"
  | "Conflict";

const CHIP_COLOR: Record<HandoverDisplayState, "default" | "info" | "success" | "warning" | "error"> = {
  Reserved: "default",
  "Awaiting acknowledgement": "info",
  Acknowledged: "success",
  Expired: "warning",
  Conflict: "error",
};

/** Pure state derivation; `now` is injectable for tests. */
export function handoverDisplayState(
  reservation: AsjReservation | null,
  handover: AsjHandover | null,
  conflict: boolean,
  now: Date = new Date(),
): HandoverDisplayState | null {
  if (conflict || handover?.state === "CONFLICT") return "Conflict";
  if (handover) {
    if (handover.state === "ACKNOWLEDGED") return "Acknowledged";
    if (handover.state === "EXPIRED") return "Expired";
    const expires = Date.parse(handover.expires_at);
    if (Number.isFinite(expires) && expires < now.getTime()) return "Expired";
    return "Awaiting acknowledgement";
  }
  if (reservation?.state === "RESERVED") return "Reserved";
  if (reservation?.state === "EXPIRED") return "Expired";
  return null;
}

export interface HandoverCardProps {
  assetName: string;
  recipientName: string;
  reservation: AsjReservation | null;
  handover: AsjHandover | null;
  /** Set when the server answered a stale-custody or handover conflict. */
  conflictMessage?: string | null;
  busy?: boolean;
  online?: boolean;
  /** Creates the handover (or replays it with the same handover id). */
  onHandover?: () => void;
}

export default function HandoverCard({
  assetName,
  recipientName,
  reservation,
  handover,
  conflictMessage = null,
  busy = false,
  online = true,
  onHandover,
}: HandoverCardProps) {
  const state = handoverDisplayState(reservation, handover, Boolean(conflictMessage));
  if (!state) return null;
  const headingId = `handover-${reservation?.id ?? handover?.id ?? "card"}-title`;

  return (
    <Card component="section" variant="outlined" aria-labelledby={headingId} sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <Typography id={headingId} variant="subtitle1" component="h3" sx={{ flexGrow: 1, overflowWrap: "anywhere" }}>
            {assetName}
          </Typography>
          <Chip label={state} color={CHIP_COLOR[state]} size="small" aria-label={`Handover state: ${state}`} />
        </Box>
        <Box role="status" aria-live="polite" sx={{ mt: 1 }}>
          {state === "Reserved" && (
            <Typography variant="body2">Reserved for {recipientName}. Hand it over to start the acknowledgement.</Typography>
          )}
          {state === "Awaiting acknowledgement" && (
            <Typography variant="body2">Handed to {recipientName}. Waiting for them to confirm.</Typography>
          )}
          {state === "Acknowledged" && (
            <Typography variant="body2">{recipientName} confirmed receipt.</Typography>
          )}
          {state === "Expired" && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              The handover expired before {recipientName} confirmed. The asset was not allocated to them.
            </Alert>
          )}
          {state === "Conflict" && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {conflictMessage ?? "This handover is in conflict and needs reconciliation."} No second asset was allocated.
            </Alert>
          )}
        </Box>
        {handover && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            Handover reference {handover.handover_id}
          </Typography>
        )}
      </CardContent>
      {state === "Reserved" && onHandover && (
        <CardActions>
          <Button
            variant="contained"
            onClick={onHandover}
            disabled={busy || !online}
            sx={{ minHeight: 44 }}
            aria-describedby={!online ? `${headingId}-offline` : undefined}
          >
            {busy ? "Handing over…" : "Hand over"}
          </Button>
          {!online && (
            <Typography id={`${headingId}-offline`} variant="caption" color="text.secondary">
              Needs a connection.
            </Typography>
          )}
        </CardActions>
      )}
    </Card>
  );
}
