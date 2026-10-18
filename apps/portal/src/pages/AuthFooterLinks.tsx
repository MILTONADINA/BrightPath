import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { useNavigate } from "react-router-dom";

/**
 * Footer help text + "resume registration" link for the Auth (sign-in) page.
 * Extracted from Auth.tsx to keep that file under the 300-line god-file limit.
 */
export function AuthFooterLinks() {
  const navigate = useNavigate();
  return (
    <>
      <Box sx={{ mt: 2.5, textAlign: "center" }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
          Staff, students, and parents are added by school administrators.
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          Contact your IT department if you need access.
        </Typography>
      </Box>

      <Box sx={{ mt: 1.5, textAlign: "center" }}>
        <Link
          component="button"
          type="button"
          variant="caption"
          color="text.secondary"
          onClick={() => { void navigate("/resume-signup"); }}
          sx={{ "&:hover": { color: "text.primary" } }}
        >
          Started signing up? Resume your registration
        </Link>
      </Box>
    </>
  );
}
