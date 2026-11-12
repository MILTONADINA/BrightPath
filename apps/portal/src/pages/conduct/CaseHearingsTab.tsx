/**
 * Hearing tab of a case: the case's hearings (one bounded page) with a link to
 * each hearing's notice and accommodation checklist. No learner identifiers
 * are shown here.
 */
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import { fetchCaseHearings } from '@/lib/api/disciplinary/conduct';
import { COPY } from './conduct-copy';
import { hearingSchedulerHref } from './conduct-paths';
import { ConductEmpty, ConductLoading, ConductQueryError } from './ConductStates';

export function CaseHearingsTab({ incidentId, enabled }: { incidentId: string; enabled: boolean }) {
  const query = useQuery({
    queryKey: ['conduct', 'hearings', incidentId],
    queryFn: () => fetchCaseHearings(incidentId),
    enabled,
    retry: false,
  });

  if (!enabled) return null;
  if (query.isPending) return <ConductLoading label="Loading hearings" />;
  if (query.isError) {
    return <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  }
  if (query.data.length === 0) return <ConductEmpty text={COPY.noHearings} />;

  return (
    <List aria-label="Hearings for this case" disablePadding>
      {query.data.map((hearing) => {
        const day = new Date(hearing.hearing_date).toLocaleDateString();
        return (
          <ListItem key={hearing.id} divider disableGutters>
            <ListItemText
              primary={`Hearing on ${day}`}
              secondary={hearing.venue ? `Venue: ${hearing.venue}` : 'Venue not recorded'}
            />
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Chip
                size="small"
                variant="outlined"
                label={hearing.is_final ? 'Status: Final' : 'Status: Not final'}
              />
              <Button
                component={RouterLink}
                to={hearingSchedulerHref(hearing.id, incidentId)}
                size="small"
                variant="outlined"
                aria-label={`${COPY.openHearing} for the hearing on ${day}`}
              >
                {COPY.openHearing}
              </Button>
            </Stack>
          </ListItem>
        );
      })}
    </List>
  );
}
