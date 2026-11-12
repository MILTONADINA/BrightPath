/**
 * Graduation (feature 84 Screen Requirements, US-84.9, US-84.10): award,
 * clearance, ceremony, certificate and invitation as SEPARATE cards, never one
 * status. Each card calls its own backend read for the caller's school leaf
 * and shows its own loading, empty, error-with-retry and denied state, so a
 * grant to one projection reveals nothing about another. Read-only screen:
 * mutations stay on their own decision flows. No polling (low data).
 */
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { AwardCard, CertificateCard, ClearanceCard, InvitationCard } from "./GraduationCards";
import { CeremonyCard } from "./GraduationCeremonyCard";

export default function GraduationPage() {
  const { getCurrentOrganizationId, getCurrentTenantId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const tenantId = getCurrentTenantId();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box component="header">
        <Typography variant="h4" component="h1">
          Graduation
        </Typography>
        <Typography color="text.secondary">
          Awards, clearances, ceremonies, certificates and alumni invitations are separate
          records. One does not decide another.
        </Typography>
      </Box>

      {!organizationId ? (
        <Alert severity="info">
          Choose a school before viewing graduation records.
        </Alert>
      ) : (
        <Box
          sx={{
            display: "grid",
            gap: 3,
            gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
          }}
        >
          <AwardCard organizationId={organizationId} />
          <ClearanceCard organizationId={organizationId} />
          <Box sx={{ gridColumn: { lg: "1 / -1" } }}>
            <CeremonyCard organizationId={organizationId} />
          </Box>
          <CertificateCard organizationId={organizationId} tenantId={tenantId} />
          <InvitationCard organizationId={organizationId} />
        </Box>
      )}
    </Box>
  );
}
