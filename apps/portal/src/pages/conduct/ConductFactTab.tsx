/**
 * FR-003 / US-60.3 (display): one tab of the case detail. Each record kind has
 * its own versions and history; nothing here edits a shared case status.
 */
import { useQuery } from '@tanstack/react-query';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import {
  fetchConductFacts,
  type ConductFactKind,
} from '@/lib/api/disciplinary/conduct';
import { COPY } from './conduct-copy';
import { ConductEmpty, ConductLoading, ConductQueryError } from './ConductStates';

function readableCode(code: string): string {
  return code.replace(/[_-]+/g, ' ');
}

export function ConductFactTab({
  incidentId,
  factKind,
  title,
  enabled,
}: {
  incidentId: string;
  factKind: ConductFactKind;
  title: string;
  enabled: boolean;
}) {
  const query = useQuery({
    queryKey: ['conduct', 'facts', incidentId, factKind],
    queryFn: () => fetchConductFacts(incidentId, factKind),
    enabled,
    retry: false,
  });

  if (!enabled) return null;
  if (query.isPending) return <ConductLoading label={`Loading ${title} records`} />;
  if (query.isError) {
    return <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  }
  if (query.data.length === 0) return <ConductEmpty text={COPY.noFacts} />;

  return (
    <List aria-label={`${title} versions`} disablePadding>
      {query.data.map((fact) => (
        <ListItem key={fact.id} divider disableGutters>
          <ListItemText
            primary={`Version ${fact.fact_version}: ${readableCode(fact.reason_code)}`}
            secondary={`Recorded ${new Date(fact.created_at).toLocaleString()}`}
          />
        </ListItem>
      ))}
    </List>
  );
}
