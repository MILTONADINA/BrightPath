import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

interface Props {
  busy: boolean;
  error: string | null;
  onRetry: () => void;
  onSignOut: () => void;
}

/** The release refusal cannot distinguish pending activation from unavailable authority. */
export function PendingSchoolNotice({ busy, error, onRetry, onSignOut }: Props) {
  return (
    <Box component="main" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 3 }}>
      <Paper sx={{ maxWidth: 480, p: { xs: 3, sm: 4 } }} aria-labelledby="school-access-title">
        <Typography id="school-access-title" component="h1" variant="h5" sx={{ mb: 2 }}>
          School access not available yet
        </Typography>
        <Typography role="status" sx={{ mb: 3 }}>
          Sign-in succeeded, but school access is not available yet. If your school is waiting for
          activation, the platform operator must activate it before you can continue. The service
          may also be temporarily unavailable. Retry, or sign out and contact the platform operator.
        </Typography>
        {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} aria-busy={busy}>
          <Button variant="contained" disabled={busy} onClick={onRetry}>Retry</Button>
          <Button variant="outlined" disabled={busy} onClick={onSignOut}>Sign out</Button>
        </Stack>
      </Paper>
    </Box>
  );
}
