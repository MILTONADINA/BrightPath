/**
 * Account and contact (US-21.4, FR-014, FR-007). Contact change with its proof
 * steps and a status view. The backend keeps this operation server-denied in
 * the current profile, so the denied state is rendered only from the server's
 * answer to a user's own submit (nothing is probed on mount).
 */
import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type {
  IdentityContactChangeResult,
  IdentityContactChannel,
} from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityLiveRegion, IdentityOffline } from "./IdentityStates";

export type AccountContactResult =
  | { kind: "state"; state: NonNullable<IdentityContactChangeResult["state"]> }
  | { kind: "failed"; outcome: IdentityOutcome };

interface AccountContactViewProps {
  online: boolean;
  submitting: boolean;
  result: AccountContactResult | null;
  onStart: (channel: IdentityContactChannel) => void;
}

const C = IDENTITY_COPY.contact;

const STATE_COPY: Readonly<Record<NonNullable<IdentityContactChangeResult["state"]>, string>> = {
  proof_pending: C.proofPending,
  disputed: C.disputed,
  completed: C.completed,
};

export function AccountContactView({ online, submitting, result, onStart }: AccountContactViewProps) {
  const [channel, setChannel] = useState<IdentityContactChannel>("phone");
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (online && !submitting) onStart(channel);
  };
  const statusMessage = result?.kind === "state" ? STATE_COPY[result.state] : "";

  return (
    <Paper component="section" aria-labelledby="identity-contact-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography id="identity-contact-title" variant="h5" component="h1">
          {C.title}
        </Typography>
        {!online ? <IdentityOffline /> : null}
        <Box component="section" aria-labelledby="identity-contact-steps">
          <Typography id="identity-contact-steps" variant="h6" component="h2">
            {C.stepsTitle}
          </Typography>
          <Box component="ol" sx={{ pl: 3, my: 1 }}>
            <li>{C.stepOne}</li>
            <li>{C.stepTwo}</li>
            <li>{C.stepThree}</li>
          </Box>
        </Box>
        <Box component="form" noValidate onSubmit={handleSubmit} aria-labelledby="identity-contact-title">
          <Stack spacing={2}>
            <TextField
              select
              label={C.channel}
              value={channel}
              onChange={(e) => setChannel(e.target.value as IdentityContactChannel)}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="phone">{C.phone}</option>
              <option value="email">{C.email}</option>
            </TextField>
            {result?.kind === "failed" ? (
              <IdentityOutcomeMessage
                outcome={result.outcome}
                onRetry={online ? () => onStart(channel) : undefined}
              />
            ) : null}
            <Box>
              <Button
                type="submit"
                variant="contained"
                disabled={!online || submitting}
                sx={IDENTITY_TARGET_SX}
              >
                {C.start}
              </Button>
            </Box>
          </Stack>
        </Box>
        <Box component="section" aria-labelledby="identity-contact-status">
          <Typography id="identity-contact-status" variant="h6" component="h2">
            {C.statusTitle}
          </Typography>
          <IdentityLiveRegion
            message={statusMessage}
            tone={result?.kind === "state" && result.state === "completed" ? "success" : "info"}
          />
        </Box>
      </Stack>
    </Paper>
  );
}
