/**
 * The five authoritative instants of a contribution, each in its own field
 * with its school-local value, timezone/calendar version and source (FR-007).
 * A missing instant reads "Not recorded"; it is never filled from the offer
 * time or the row creation time.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  CONTRIBUTION_INSTANT_FIELDS,
  type ContributionInstants as Instants,
} from '@/lib/api/alumni-contributions';
import { formatInstant, INSTANT_LABELS } from './contribution-labels';

export function ContributionInstants({ instants }: { instants: Instants }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' },
        columnGap: 1.5,
        rowGap: 0.5,
      }}
    >
      {CONTRIBUTION_INSTANT_FIELDS.map((field) => {
        const { value, detail } = formatInstant(instants?.[field] ?? null);
        return (
          <Box key={field} sx={{ display: 'contents' }} data-instant={field}>
            <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
              {INSTANT_LABELS[field]}
            </Typography>
            <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="body2" color={detail ? 'text.primary' : 'text.secondary'}>
                {value}
              </Typography>
              {detail && (
                <Typography variant="caption" color="text.secondary">
                  {detail}
                </Typography>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
