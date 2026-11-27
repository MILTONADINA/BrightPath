/**
 * Feature 42 FR-010 / US-42.4: Security > MFA in BFF mode. Mounts
 * MfaCeremonyPanel in replace mode; replacement needs a FACTOR_CHANGE
 * elevation (the panel opens StepUpDialog) and ends every session. No
 * provider MFA call, no SMS or email fallback, and a local biometric success
 * never counts as elevation.
 *
 * OPEN QUESTION (FR-010, s42): no specified operation lists the principal's
 * active factor references, so no factor can be pre-selected for
 * replacement; the panel shows the operator-assisted reset text and keeps
 * the replace action disabled until one is specified (deny by default).
 */
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { MfaCeremonyPanel } from "./MfaCeremonyPanel";
import type { StepUpFactor } from "./StepUpDialog";

interface Props {
  activeFactors?: readonly StepUpFactor[];
  replaceFactorRef?: string;
}

const NO_FACTORS: readonly StepUpFactor[] = [];

export function BffMfaSettingsPanel({ activeFactors = NO_FACTORS, replaceFactorRef }: Props) {
  const navigate = useNavigate();
  return (
    <Box sx={{ maxWidth: 560, mx: "auto", p: { xs: 2, sm: 3 } }}>
      <Typography variant="h5" component="h1" sx={{ fontWeight: 600, mb: 1 }}>
        Two-step sign-in
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Replace an authenticator app. You will confirm your password and a current code first.
      </Typography>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
        <MfaCeremonyPanel
          mode="replace"
          activeFactors={activeFactors}
          replaceFactorRef={replaceFactorRef}
          onSignIn={() => { void navigate("/auth", { replace: true }); }}
        />
      </Paper>
    </Box>
  );
}
