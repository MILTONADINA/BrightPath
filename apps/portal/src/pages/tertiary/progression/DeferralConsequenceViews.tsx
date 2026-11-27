/**
 * Consequence views for the deferral and reinstatement forms. Consequences are
 * never typed by staff: they are listed from the selected policy body before
 * the decision, and read back from the backend's recorded decision after it.
 */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { classifyFailure, fetchDeferralConsequences } from './progression-api';

const LABEL: Record<string, string> = {
  academic: 'Academic',
  fee: 'Fees',
  access: 'Access',
  return: 'Return',
};

function show(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
  return value === null || value === undefined ? 'Not recorded' : JSON.stringify(value);
}

export function ConsequenceList({
  title,
  values,
}: {
  title: string;
  values: Record<string, unknown>;
}) {
  const entries = Object.entries(values);
  return (
    <Box sx={{ mt: 1 }}>
      <Typography variant="subtitle2" component="h4">
        {title}
      </Typography>
      {entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          None recorded.
        </Typography>
      ) : (
        <Box component="dl" sx={{ m: 0 }}>
          {entries.map(([key, value]) => (
            <Box key={key} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
                {LABEL[key] ?? key.replace(/_/g, ' ')}:
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {show(value)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** The consequences (and any revalidation receipt) the backend recorded for a decision. */
export function RecordedConsequences({
  organizationId,
  deferralId,
}: {
  organizationId: string;
  deferralId: string;
}) {
  const query = useQuery({
    queryKey: ['tertiary-deferral-consequences', organizationId, deferralId],
    queryFn: () => fetchDeferralConsequences(organizationId, deferralId),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: (count, error) => classifyFailure(error) === 'error' && count < 1,
  });

  if (query.isPending) {
    return (
      <Box aria-live="polite" sx={{ mt: 1 }}>
        <CircularProgress size={18} aria-label="Loading recorded consequences" />
      </Box>
    );
  }
  if (query.isError) {
    return (
      <Typography variant="body2" sx={{ mt: 1 }}>
        {classifyFailure(query.error) === 'denied'
          ? 'You may not view the recorded consequences.'
          : 'The recorded consequences could not be loaded. Open the record to see them.'}
      </Typography>
    );
  }
  return (
    <Box aria-live="polite">
      <ConsequenceList title="Recorded consequences" values={query.data.consequences} />
      {query.data.revalidation && (
        <ConsequenceList title="Revalidation receipt" values={query.data.revalidation} />
      )}
    </Box>
  );
}
