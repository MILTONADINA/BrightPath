import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/**
 * Footer help text for the Auth (sign-in) page. The former "resume
 * registration" link is removed: self-service sign-up is off in release 1
 * (OWNER-IDENTITY-001), so there is no registration to resume.
 */
export function AuthFooterLinks() {
  return (
    <Box sx={{ mt: 2.5, textAlign: "center" }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
        Staff, students, and parents are added by school administrators.
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
        Contact your IT department if you need access.
      </Typography>
    </Box>
  );
}
