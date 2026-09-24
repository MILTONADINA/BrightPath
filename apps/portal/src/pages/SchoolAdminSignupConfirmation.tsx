import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";

interface SchoolAdminSignupConfirmationProps {
  isLoading: boolean;
  navigate: (path: string) => void;
}

export function SchoolAdminSignupConfirmation({
  isLoading,
  navigate,
}: SchoolAdminSignupConfirmationProps) {
  return (
    <>
      <Button
        type="submit"
        variant="contained"
        fullWidth
        disabled={isLoading}
        sx={{ height: 48, fontSize: "1rem", fontWeight: 600, textTransform: "none" }}
      >
        {isLoading && (
          <CircularProgress size={18} sx={{ mr: 1, color: "inherit" }} />
        )}
        Create Account &amp; Continue
      </Button>

      <Box sx={{ mt: 2.5, textAlign: "center" }}>
        <Typography variant="body2" color="text.secondary">
          Already have an account?{" "}
          <Link
            component="button"
            type="button"
            variant="body2"
            onClick={() => navigate("/auth")}
            sx={{ fontWeight: 600 }}
          >
            Sign in
          </Link>
        </Typography>
      </Box>

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ mt: 1, textAlign: "center", display: "block" }}
      >
        By creating an account, you agree to our Terms of Service
      </Typography>
    </>
  );
}
