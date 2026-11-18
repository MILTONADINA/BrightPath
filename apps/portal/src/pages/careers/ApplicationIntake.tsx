/**
 * US-32.2 (applicant side): the accessible application form shell
 * (features/feature-32-recruitment.md, Screen Requirements > Applicant).
 *
 * O-32-1 (decided 2026-10-09): there is no applicant surface in release 1, and
 * OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS issues no applicant capability token.
 * This page therefore renders only the closed state. It imports no API client,
 * makes no network call, keeps no local draft and collects nothing. When a
 * recruitment profile enables intake, the form is added behind the BFF and
 * release admission; it is not switched on here by a flag.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export default function ApplicationIntake() {
  return (
    <Box
      component="main"
      aria-labelledby="application-intake-title"
      sx={{ maxWidth: 560, mx: 'auto', px: 2, py: 4, display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography id="application-intake-title" component="h1" variant="h5" sx={{ fontWeight: 700 }}>
        Apply for a job
      </Typography>
      <Alert severity="info" role="status" data-testid="application-intake-closed">
        <AlertTitle>Not accepting applications in this release</AlertTitle>
        Schools are not taking applications through BrightPath yet. Nothing has been sent and nothing
        about you has been stored. Please contact the school directly to apply.
      </Alert>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        When applications open, we will ask only what we need to consider you for the job, and we will
        tell you what we collect and why before you send anything.
      </Typography>
    </Box>
  );
}
