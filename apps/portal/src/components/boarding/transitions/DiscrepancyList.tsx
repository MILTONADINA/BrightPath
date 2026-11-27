/**
 * Open return discrepancies for the actors the server admits (US-06.8,
 * FR-008). Ids, kind and times only; no welfare, health, conduct or contact
 * detail. Discrepancies stay listed until a person resolves them on the
 * reconciliation screen; nothing here closes an incident or health workflow.
 */

import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useReturnDiscrepancies } from '@/hooks/useBoarding/use-transitions';
import { EmptyListState, QueryStates } from './ScreenStates';
import { formatDateTime } from './format';

const KIND_LABELS: Record<string, string> = {
  DUPLICATE_RETURN: 'Return recorded more than once',
  RETURN_WITHOUT_DEPARTURE: 'Return with no recorded departure',
  RETURN_BEFORE_DEPARTURE: 'Return earlier than the recorded departure',
};

export function discrepancyKindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? 'Return needs review';
}

export function DiscrepancyList() {
  const query = useReturnDiscrepancies();
  const rows = query.data ?? [];
  return (
    <Box>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        Return discrepancies
      </Typography>
      <QueryStates
        query={query}
        loadingLabel="Loading return discrepancies"
        isEmpty={rows.length === 0}
        empty={<EmptyListState title="No open return discrepancies" />}
      >
        <List dense aria-label="Open return discrepancies">
          {rows.map((row) => (
            <ListItem key={row.id} divider>
              <ListItemText
                primary={discrepancyKindLabel(row.kind)}
                secondary={`Observed: ${formatDateTime(row.observed_at)} · Listed: ${formatDateTime(row.created_at)}`}
              />
            </ListItem>
          ))}
        </List>
      </QueryStates>
    </Box>
  );
}
