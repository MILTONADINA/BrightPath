import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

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
        sx={{ width: '100%', height: { sm: 48 }, fontSize: '1rem' }}
        disabled={isLoading}
      >
        {isLoading && (
          <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
        )}
        Create Account & Continue
      </Button>

      <Box sx={{ mt: { sm: 3 } ,  mt: 2.5, textAlign: 'center' }}>
        <Button
          type="button"
          variant="link"
          sx={{ fontSize: { sm: '1rem' }, minHeight: '44px' }}
          onClick={() => navigate("/auth")}
        >
          Already have an account? Sign in
        </Button>
      </Box>

      <Box sx={{ fontSize: { sm: '0.875rem' } ,  mt: 1, textAlign: 'center', fontSize: '0.75rem', color: 'text.secondary' }}>
        <p>By creating an account, you agree to our Terms of Service</p>
      </Box>
    </>
  );
}
