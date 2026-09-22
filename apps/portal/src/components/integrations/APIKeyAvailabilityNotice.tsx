import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';

interface APIKeyAvailabilityNoticeProps {
  notes?: string[];
}

export function APIKeyAvailabilityNotice({
  notes = [],
}: APIKeyAvailabilityNoticeProps) {
  return (
    <Alert severity="warning">
      <AlertTitle>API-key authentication is not available</AlertTitle>
      BrightPath does not currently accept API keys on any request path.
      Issuance and re-enabling are not published. Existing metadata may be
      reviewed and revoked for cleanup only.
      {notes.length > 0 && (
        <Box component="ul" sx={{ mb: 0, pl: 2.5 }}>
          {notes.map((note) => <li key={note}>{note}</li>)}
        </Box>
      )}
    </Alert>
  );
}
