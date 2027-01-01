import { Alert, Box, Button, Typography } from '@mui/material';

/** The newest saved draft, in full, before a second person publishes it. */
export function DraftReview({
  rows,
  busy,
  onPublish,
}: {
  rows: readonly (readonly [string, string])[];
  busy: boolean;
  onPublish: () => void;
}) {
  return (
    <Box component="section" aria-label="Draft awaiting publication" sx={{ mt: 3 }}>
      <Alert severity="info" sx={{ mb: 2 }}>
        This draft is not in force. A person other than its author publishes it.
      </Alert>
      <Box component="dl" sx={{ m: 0, mb: 2 }}>
        {rows.map(([label, value]) => (
          <Box key={label} sx={{ display: 'flex', gap: 1 }}>
            <Typography component="dt" color="text.secondary">
              {label}:
            </Typography>
            <Typography component="dd" sx={{ m: 0 }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
      <Button variant="outlined" onClick={onPublish} disabled={busy}>
        Publish reviewed draft
      </Button>
    </Box>
  );
}
