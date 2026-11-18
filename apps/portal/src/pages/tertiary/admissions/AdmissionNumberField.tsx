/**
 * Admission number (feature 84, FR-007, US-84.6): read-only after allocation.
 * There is deliberately NO edit control: the number is allocated by the
 * server after the enrolment commits, is non-secret and grants no access.
 */
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  admissionsKeys,
  fetchAdmissionIdentifier,
  isDenied,
  MIN_REFRESH_MS,
} from './admissions-api';
import { DeniedState, RetryError } from './AdmissionStates';

interface Props {
  organizationId: string;
  enrolmentId: string | null;
}

export function AdmissionNumberField({ organizationId, enrolmentId }: Props) {
  const identifier = useQuery({
    queryKey: admissionsKeys.identifier(organizationId, enrolmentId ?? ''),
    enabled: Boolean(enrolmentId),
    queryFn: () => fetchAdmissionIdentifier(organizationId, enrolmentId as string),
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: (count, error) => !isDenied(error) && count < 2,
  });

  const labelId = 'admission-number-label';
  let value: ReactNode;
  if (!enrolmentId) {
    value = <Typography color="text.secondary">Not enrolled yet</Typography>;
  } else if (identifier.isLoading) {
    value = <Skeleton width={160} aria-label="Loading admission number" />;
  } else if (identifier.isError) {
    value = isDenied(identifier.error) ? (
      <DeniedState message="You do not have access to admission numbers." />
    ) : (
      <RetryError
        message="The admission number could not be loaded."
        onRetry={() => void identifier.refetch()}
      />
    );
  } else if (!identifier.data?.admission_number) {
    value = <Typography color="text.secondary">Not allocated yet</Typography>;
  } else {
    value = (
      <Typography
        component="output"
        aria-labelledby={labelId}
        sx={{ fontFamily: 'monospace', fontSize: '1.1rem', userSelect: 'all' }}
      >
        {identifier.data.admission_number}
      </Typography>
    );
  }

  return (
    <Box>
      <Typography id={labelId} variant="subtitle2" component="h3">
        Admission number
      </Typography>
      {value}
      {identifier.data?.format_version && (
        <Typography variant="caption" color="text.secondary" component="p">
          Format {identifier.data.format_version}
          {identifier.data.allocated_at
            ? `, allocated ${new Date(identifier.data.allocated_at).toLocaleDateString()}`
            : ''}
        </Typography>
      )}
    </Box>
  );
}
