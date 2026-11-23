import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";

interface DiagnosisViewProps {
  onCompleteSetup: () => void;
  onContactSupport: () => void;
  onLogout: () => void;
  email?: string;
}

export function TimedOutView({ onCompleteSetup, onLogout }: DiagnosisViewProps) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
      <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <Box sx={{ width: 64, height: 64, borderRadius: "50%", bgcolor: "warning.light", display: "flex", alignItems: "center", justifyContent: "center", mb: 3 }}>
            <ErrorIcon sx={{ fontSize: 32, color: "warning.dark" }} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>Taking Longer Than Expected</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            We could not verify your account status. This may be a temporary connection issue.
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
            <Button variant="contained" fullWidth onClick={() => window.location.reload()} startIcon={<RefreshIcon />} sx={{ height: 44, textTransform: "none", fontWeight: 600 }}>Try Again</Button>
            <Button variant="outlined" fullWidth onClick={onCompleteSetup} startIcon={<SchoolIcon />} sx={{ height: 44, textTransform: "none" }}>Complete School Setup</Button>
            <Button variant="outlined" fullWidth onClick={onLogout} sx={{ height: 44, textTransform: "none" }}>Sign Out</Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}

export function NoRolesView({ onContactSupport, onLogout }: DiagnosisViewProps) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
      <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <Box sx={{ width: 64, height: 64, borderRadius: "50%", bgcolor: "warning.light", display: "flex", alignItems: "center", justifyContent: "center", mb: 3 }}>
            <AdminPanelSettingsIcon sx={{ fontSize: 32, color: "warning.dark" }} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>Role Assignment Pending</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Your school account exists, but your role has not been assigned yet.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Please contact your school administrator to assign your role, or reach out to our support team for help.
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
            <Button variant="contained" fullWidth onClick={onContactSupport} startIcon={<MailIcon />} sx={{ height: 44, textTransform: "none", fontWeight: 600 }}>Contact Support</Button>
            <Button variant="outlined" fullWidth onClick={() => window.location.reload()} startIcon={<RefreshIcon />} sx={{ height: 44, textTransform: "none" }}>Check Again</Button>
            <Button variant="outlined" fullWidth onClick={onLogout} sx={{ height: 44, textTransform: "none" }}>Sign Out</Button>
          </Box>
          <Divider sx={{ width: "100%", my: 3 }} />
          <Typography variant="body2" color="text.secondary">
            Support: <Link href="mailto:miltonadina@gmail.com" underline="hover">miltonadina@gmail.com</Link>
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}

/**
 * OWNER-GRANT-001 A: the principal holds live access grants but no portal
 * screen bound in this release serves them. Not "role pending": nothing is
 * waiting to be assigned.
 */
export function GrantsWithoutScreenView({ onContactSupport, onLogout }: DiagnosisViewProps) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
      <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <Box sx={{ width: 64, height: 64, borderRadius: "50%", bgcolor: "info.light", display: "flex", alignItems: "center", justifyContent: "center", mb: 3 }}>
            <AdminPanelSettingsIcon sx={{ fontSize: 32, color: "info.dark" }} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>No Portal Screen for Your Access Yet</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Your school access is active, but none of the tasks it allows has a screen in this portal release yet.
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
            <Button variant="contained" fullWidth onClick={onContactSupport} startIcon={<MailIcon />} sx={{ height: 44, textTransform: "none", fontWeight: 600 }}>Contact Support</Button>
            <Button variant="outlined" fullWidth onClick={() => window.location.reload()} startIcon={<RefreshIcon />} sx={{ height: 44, textTransform: "none" }}>Check Again</Button>
            <Button variant="outlined" fullWidth onClick={onLogout} sx={{ height: 44, textTransform: "none" }}>Sign Out</Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
