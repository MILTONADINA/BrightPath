import { Box, Typography } from "@mui/material";
import { formatInvitationRoleLabel } from "../acceptInvitationViews.helpers";

interface MaskedInvitationSummaryProps {
  role: string;
  schoolName: string | null;
  maskedEmail: string | null;
}

/**
 * Feature 96 Screen Requirements ("Accept screen"): a valid pending invitation
 * shows the school name, role label and a MASKED address only — never the full
 * address, username or display name (the preview never returns them).
 */
export function MaskedInvitationSummary({
  role,
  schoolName,
  maskedEmail,
}: MaskedInvitationSummaryProps) {
  const rows: Array<{ label: string; value: string; testId: string }> = [
    { label: "School", value: schoolName ?? "Not school-specific", testId: "invitation-school" },
    { label: "Role", value: formatInvitationRoleLabel(role), testId: "invitation-role" },
    { label: "Invitation sent to", value: maskedEmail ?? "", testId: "invitation-masked-email" },
  ];
  return (
    <Box
      component="dl"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 0, mx: 0, mb: 3, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}
    >
      {rows.map((row) => (
        <div key={row.label}>
          <Typography component="dt" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {row.label}
          </Typography>
          <Typography
            component="dd"
            data-testid={row.testId}
            sx={{ fontWeight: 500, m: 0, overflowWrap: 'anywhere' }}
          >
            {row.value}
          </Typography>
        </div>
      ))}
    </Box>
  );
}
