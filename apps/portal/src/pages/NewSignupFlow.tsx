import { useNavigate } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Typography from "@mui/material/Typography";
import PersonAddIcon from "@mui/icons-material/PersonAdd";

/**
 * Self-service sign-up is not enabled in the active release profile
 * (OWNER-IDENTITY-001: release-1 accounts exist only as invited accounts) and
 * this page is not routed. FR-002 / FR-011 / ADR-005: the browser never calls
 * provider Auth, so the former direct sign-up and password-set paths are
 * removed and the page renders the release-disabled notice only. Accounts are
 * created by invitation and the emailed single-use setup link, both mediated
 * by NestJS.
 */
export default function NewSignupFlow() {
  const navigate = useNavigate();
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 520 }}>
        <CardHeader
          avatar={<PersonAddIcon color="primary" />}
          title={<Typography variant="h6">Sign-up is not available</Typography>}
        />
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Alert severity="info">
            Accounts are created by invitation from your school administrator. Use the invitation and
            setup links you received by email to set your password.
          </Alert>
          <Button variant="contained" sx={{ minHeight: 44 }} onClick={() => { void navigate("/auth"); }}>
            Go to sign in
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
