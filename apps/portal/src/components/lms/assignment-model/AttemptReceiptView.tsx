/**
 * Feature 65 / US-65.4: the authoritative receipt. It shows the canonical server receipt
 * instant, its school-local value and time zone, and a distinct "captured on device at"
 * line only when the device supplied one. A replayed submit returns the original receipt,
 * so rendering the same receipt object always shows the same values. The attempt state is
 * text (with an icon), never colour alone; grading never changes it.
 */
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import type { LmsReceipt } from "@/lib/api/lmsAssignmentModel";
import { formatLocalWallClock } from "./PublishedPolicySummary.helpers";
import { STATE_LABELS } from "./AttemptReceiptView.helpers";

export function AttemptStateText({ state }: { state: string }) {
  const entry = STATE_LABELS[state] ?? { label: "Unknown state", icon: <HelpOutlineIcon fontSize="small" /> };
  return <Chip icon={entry.icon} label={`State: ${entry.label}`} variant="outlined" size="small" />;
}

interface Props {
  receipt: LmsReceipt;
  attemptState?: string;
}

export function AttemptReceiptView({ receipt, attemptState }: Props) {
  return (
    <Box component="section" aria-label="Submission receipt" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Typography component="h3" variant="subtitle1">
        Receipt
      </Typography>
      {attemptState && <AttemptStateText state={attemptState} />}
      <Typography variant="body2" data-testid="lms-receipt-local">
        Received (school local time): {formatLocalWallClock(receipt.local_value)} {receipt.tz_name}
      </Typography>
      <Typography variant="body2" data-testid="lms-receipt-instant">
        Received (canonical instant): {receipt.received_at}
      </Typography>
      {receipt.client_captured_at && (
        <Typography variant="body2" data-testid="lms-receipt-captured">
          Captured on device at: {receipt.client_captured_at}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        Receipt {receipt.id}, policy version {receipt.policy_version}, assignment version {receipt.assignment_version}
      </Typography>
    </Box>
  );
}
