/**
 * Read-only employment status for the staff detail page (feature-16 Screen
 * Requirements "Staff detail"). Shows the legacy status label as text and the
 * current employment transition, if any. It is never an editable input: exits,
 * dismissals and restorations are recorded only through their own protected
 * workflows, so this field offers no way to change status.
 */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { getCurrentTransition } from '../employmentApi';
import { classifyEmploymentError } from '../employmentErrors';
import { StatusChip } from './PageStates';

const TRANSITION_LABELS: Record<string, string> = {
  resignation: 'Resignation',
  contract_end: 'Contract end',
  retirement: 'Retirement',
  death_closure: 'Closure',
  transfer: 'Transfer',
  restoration: 'Restoration',
};

export function CurrentTransitionField({ staffId, legacyStatus }: { staffId: string; legacyStatus?: string | null }) {
  const query = useQuery({
    queryKey: ['employment', 'staff', staffId, 'current-transition'],
    queryFn: () => getCurrentTransition(staffId),
    enabled: staffId !== '',
    retry: false,
    staleTime: 60_000,
  });

  let transition: string;
  if (query.isLoading) transition = 'Loading…';
  else if (query.isError) {
    transition = classifyEmploymentError(query.error).kind === 'offline' ? 'Online required' : 'Not available';
  } else if (!query.data) transition = 'No exit or change recorded';
  else {
    const label = TRANSITION_LABELS[query.data.transition_type] ?? query.data.transition_type.replace(/_/g, ' ');
    transition = `${label}, effective ${query.data.effective_date}`;
  }

  return (
    <Box data-testid="employment-status-readonly" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {legacyStatus ? <StatusChip status={legacyStatus} /> : <span>—</span>}
      <Typography component="span" sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
        Current transition: {transition}
      </Typography>
    </Box>
  );
}
