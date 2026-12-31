/** Feature 09 FR-031: who approving now would reach and leave out, as numbers only. */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { LeftOut } from './bulk-notices-api';

const REASONS = {
  consent_withdrawn: 'Consent withdrawn, refused or never given',
  blocked: 'Blocked',
  opted_out: 'Opted out',
  no_current_relationship: 'No current relationship',
} as const;

export function LeftOutCounts({ leftOut }: { leftOut: LeftOut | undefined }) {
  // Not counted is not zero (INV-TRUTH-001).
  if (!leftOut) {
    return (
      <Typography variant="body2">
        The guardians who would receive it could not be counted.
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="body2">Guardians who will receive it: {leftOut.will_receive}</Typography>
      {leftOut.total !== null && (
        <Typography variant="body2">Guardians left out: {leftOut.total}</Typography>
      )}
      {leftOut.by_reason && (
        <Box component="ul" sx={{ m: 0 }}>
          {leftOut.by_reason.map(({ reason, count }) => (
            <Typography component="li" variant="body2" key={reason}>
              {REASONS[reason]}: {count}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}
