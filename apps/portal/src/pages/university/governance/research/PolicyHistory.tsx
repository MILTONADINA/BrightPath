import { Box, Typography } from '@mui/material';
import type { PolicyHistoryEntry } from './policy-api';

const WORDS = { publish: 'published', withdraw: 'withdrawn' };

/** The newest 100 publications and withdrawals of one programme and family. */
export function PolicyHistory({ entries }: { entries: PolicyHistoryEntry[] }) {
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2">
        History
      </Typography>
      {entries.length === 0 && (
        <Typography color="text.secondary">Nothing was published yet.</Typography>
      )}
      {entries.map((entry) => (
        <Typography key={entry.id} variant="body2">
          Version {entry.version} {WORDS[entry.action]}, from {entry.valid_from}, until{' '}
          {entry.valid_to ?? 'no end date'}. Reason: {entry.reason}
        </Typography>
      ))}
    </Box>
  );
}
