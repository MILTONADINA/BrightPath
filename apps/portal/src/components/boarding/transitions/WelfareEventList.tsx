/**
 * Restricted welfare projection for one learner (US-06.9, FR-009). The server
 * audits every read. A caller outside the welfare audience sees the single
 * denied state, which is the same as "not found", so existence is not revealed.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useWelfareEvents } from '@/hooks/useBoarding/use-welfare-events';
import { WELFARE_CATEGORY_LABELS, type WelfareEventCategory } from '@/lib/api/boarding/welfare-events';
import { EmptyListState, QueryStates } from './ScreenStates';
import { formatDateTime } from './format';

function categoryLabel(value: string): string {
  return WELFARE_CATEGORY_LABELS[value as WelfareEventCategory] ?? 'Support event';
}

export function WelfareEventList({ learnerId }: { learnerId: string }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors.length > 0 ? cursors[cursors.length - 1] : undefined;
  const query = useWelfareEvents(learnerId, after);
  const rows = query.data?.rows ?? [];
  const nextCursor = query.data?.nextCursor ?? null;

  return (
    <Box>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        Support events
      </Typography>
      <QueryStates
        query={query}
        loadingLabel="Loading support events"
        isEmpty={rows.length === 0 && cursors.length === 0}
        empty={<EmptyListState title="No support events recorded" />}
      >
        <List aria-label="Support events">
          {rows.map((row) => (
            <ListItem key={row.id} divider alignItems="flex-start">
              <ListItemText
                primary={`${categoryLabel(row.category)} · ${formatDateTime(row.created_at)}`}
                secondary={row.detail}
                slotProps={{ secondary: { sx: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } } }}
              />
            </ListItem>
          ))}
        </List>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button disabled={cursors.length === 0} onClick={() => setCursors((c) => c.slice(0, -1))} sx={{ minHeight: 48 }}>
            Previous page
          </Button>
          <Button
            disabled={!nextCursor}
            onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}
            sx={{ minHeight: 48 }}
          >
            Next page
          </Button>
        </Box>
      </QueryStates>
    </Box>
  );
}
