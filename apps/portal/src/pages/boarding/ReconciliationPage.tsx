/**
 * Boarding reconciliation list (US-06.8, FR-008, FR-012).
 *
 * Open uncertain-occupancy, out-of-order transition and overdue/discrepant
 * return items for the caller's dormitories, cursor-paged (at most 100). Each
 * item shows both observations and the resolution options the server admits.
 * Resolving appends a resolution fact; no observation is deleted and no
 * incident or health workflow is closed. Online only.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useReconciliationItems } from '@/hooks/useBoarding/use-reconciliation';
import { BOARDING_COPY } from '@/components/boarding/transitions/messages';
import { ReconciliationItemCard } from '@/components/boarding/transitions/ReconciliationItemCard';
import {
  EmptyListState,
  OfflineNotice,
  ProcedureNotice,
  QueryStates,
} from '@/components/boarding/transitions/ScreenStates';

export default function ReconciliationPage() {
  const online = useOnlineStatus();
  const [cursors, setCursors] = useState<string[]>([]);
  const [resolvedCount, setResolvedCount] = useState(0);
  const after = cursors.length > 0 ? cursors[cursors.length - 1] : undefined;
  const page = useReconciliationItems(after);
  const items = page.data?.rows ?? [];
  const nextCursor = page.data?.nextCursor ?? null;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, marginInline: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Reconciliation
      </Typography>
      <ProcedureNotice />
      {!online && <OfflineNotice />}
      <Box aria-live="polite">
        {resolvedCount > 0 && (
          <Alert severity="success" sx={{ mb: 2 }} data-testid="resolution-confirmed">
            {BOARDING_COPY.resolutionRecorded}
          </Alert>
        )}
      </Box>
      <QueryStates
        query={page}
        loadingLabel="Loading items to reconcile"
        isEmpty={items.length === 0 && cursors.length === 0}
        empty={<EmptyListState title={BOARDING_COPY.nothingToReconcile} />}
      >
        <Stack spacing={2}>
          {items.map((item) => (
            <ReconciliationItemCard
              key={item.id}
              item={item}
              online={online}
              onResolved={() => setResolvedCount((count) => count + 1)}
            />
          ))}
          {items.length === 0 && <EmptyListState title="No more items on this page" />}
        </Stack>
        <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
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
