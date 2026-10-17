/**
 * Transient SMTP connection probe.
 *
 * INV-TRUTH-003: production email delivery is configured by the edge-function
 * RESEND_API_KEY / SENDGRID_API_KEY / FROM_EMAIL secrets. The old page saved a
 * separate `email_settings` JSON object that no sender consumed, so its Save,
 * Enabled, From-address and provider controls looked operational but could not
 * affect a delivery. This component exposes only the one real operation the
 * backend supports here: an SMTP connection probe. Probe credentials stay in
 * component memory and are never represented as production configuration.
 */

import SendIcon from "@mui/icons-material/Send";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  TextField,
  Typography,
} from "@mui/material";

export interface EmailSettings {
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_password: string;
}

interface EmailSettingsTabProps {
  settings: EmailSettings;
  onSettingsChange: (settings: EmailSettings) => void;
  onTestEmail: () => void;
  testingEmail: boolean;
}

export function EmailSettingsTab({
  settings,
  onSettingsChange,
  onTestEmail,
  testingEmail,
}: EmailSettingsTabProps) {
  const canProbe =
    settings.smtp_host.trim().length > 0 &&
    settings.smtp_user.trim().length > 0 &&
    Number.isInteger(settings.smtp_port) &&
    settings.smtp_port > 0 &&
    settings.smtp_port <= 65_535;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Alert severity="warning" data-testid="email-probe-not-configuration">
        This is a one-time SMTP connection probe. The values are not saved and
        do not configure BrightPath email delivery; production delivery uses
        deployment secrets managed outside this screen.
      </Alert>

      <Card>
        <CardHeader
          title="SMTP connection probe"
          subheader="Verify that the backend can authenticate to an SMTP endpoint"
        />
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            label="SMTP host"
            value={settings.smtp_host}
            onChange={(event) =>
              onSettingsChange({ ...settings, smtp_host: event.target.value })
            }
            placeholder="smtp.example.com"
            fullWidth
          />
          <TextField
            label="Port"
            type="number"
            value={settings.smtp_port}
            onChange={(event) =>
              onSettingsChange({
                ...settings,
                smtp_port: Number.parseInt(event.target.value, 10) || 0,
              })
            }
            inputProps={{ min: 1, max: 65_535 }}
            fullWidth
          />
          <TextField
            label="Username"
            value={settings.smtp_user}
            onChange={(event) =>
              onSettingsChange({ ...settings, smtp_user: event.target.value })
            }
            fullWidth
          />
          <TextField
            label="Password"
            type="password"
            value={settings.smtp_password}
            onChange={(event) =>
              onSettingsChange({ ...settings, smtp_password: event.target.value })
            }
            fullWidth
          />

          <Button
            variant="contained"
            onClick={onTestEmail}
            disabled={testingEmail || !canProbe}
            startIcon={
              testingEmail ? <CircularProgress size={16} color="inherit" /> : <SendIcon />
            }
          >
            Test SMTP connection
          </Button>
          <Typography variant="caption" color="text.secondary">
            A successful probe confirms connectivity only. It does not send a
            message or change the sender used by BrightPath.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
