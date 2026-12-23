import { useId, type ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { CommittedRegisterView } from '@/lib/api/attendance-configured-register';

/** The named, read-only frame every state of the committed record renders in. */
export function CommittedRecordSection({ children }: { children: ReactNode }) {
  const headingId = useId();
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ mt: 2 }}>
      <Typography id={headingId} component="h3" variant="subtitle1" sx={{ mb: 1 }}>
        Committed record
      </Typography>
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>{children}</Stack>
    </Box>
  );
}

function committedAt(value: string, timeZone: string | undefined): string {
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone })
    .format(at);
}

/** Only what the published read returns. */
export function CommittedRecordSummary({ record }: { record: CommittedRegisterView }) {
  const { locale } = useTenantConfig();
  const committer = record.committed_by?.display_name?.trim();
  return (
    <Box>
      <Typography variant="body2">Committed at: {committedAt(record.committed_at, locale.timezone)}</Typography>
      <Typography variant="body2">Committed by: {committer ? committer : 'not provided by this record'}</Typography>
      <Typography variant="body2">Marks committed: {record.entry_count}</Typography>
      {record.entry_count === 0 && (
        <Typography variant="body2">The committed record holds no marks.</Typography>
      )}
    </Box>
  );
}
