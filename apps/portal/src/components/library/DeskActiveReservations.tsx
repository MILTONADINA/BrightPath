/**
 * FR-006 / FR-019 active reservations at the desk (GET
 * /library/reservations/allocations?status=active). Any active reservation in
 * the school can be cancelled here, not only those made in this session. A
 * repeated cancel answers with the first result, so capacity is released once.
 */
import { useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useCancelLibraryReservation } from '@/hooks/useLibraryCirculationDesk';
import { useLibraryActiveAllocations } from '@/hooks/useLibraryReads';
import type { LibraryAllocation } from '@/lib/api/library/reads';
import { classifyLibraryError, formatLibraryInstant } from '@/lib/api/library/library-request';
import { LibraryListSection } from './LibraryListSection';
import { LibraryFailureMessage } from './LibraryViewStates';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

export function DeskActiveReservations(props: { labels: Map<string, string> }) {
  const online = useOnlineStatus();
  const list = useLibraryActiveAllocations();
  const cancel = useCancelLibraryReservation();
  const intent = useLibraryIntent();
  const target = useRef<string | null>(null);
  const failure = cancel.error ? classifyLibraryError(cancel.error, online) : null;

  const label = (r: LibraryAllocation) => {
    const id = r.copy_id ?? r.licence_id ?? '';
    return props.labels.get(id) ?? (r.copy_id ? `Copy reference ${id}` : `Licence reference ${id}`);
  };
  const cancelOne = (r: LibraryAllocation) => {
    // One intent per reservation: a retry of the same cancel reuses it.
    if (target.current !== r.id) intent.renew();
    target.current = r.id;
    cancel.mutate({ id: r.id, intentId: intent.take() }, { onSuccess: () => intent.renew() });
  };

  return (
    <Box component="section" aria-labelledby="desk-active-reservations-heading" sx={{ display: 'grid', gap: 1.5 }}>
      <Typography id="desk-active-reservations-heading" component="h3" variant="subtitle1">
        Active reservations
      </Typography>
      {failure && (
        <LibraryFailureMessage failure={failure} copy={{ conflict: 'This reservation is no longer active. Nothing changed.' }} />
      )}
      <LibraryListSection
        query={list}
        copy={{
          loading: 'Loading reservations',
          errorTitle: 'The reservations could not be loaded',
          empty: 'No active reservations',
          loadMore: 'Load more reservations',
          loadingMore: 'Loading more reservations',
          partial: (shown, total) => `Showing ${shown} of ${total} active reservations.`,
        }}
      >
        {(rows) => (
          <Box component="ul" aria-label="Active reservations" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
            {rows.map((r) => (
              <Box component="li" key={r.id} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                <Typography component="span" sx={{ flex: '1 1 12rem', ...LIBRARY_WRAP_SX }}>
                  {`${label(r)} — held until ${formatLibraryInstant(r.expiry_date)}`}
                </Typography>
                <Button
                  variant="outlined"
                  sx={LIBRARY_TARGET_SX}
                  disabled={!online || cancel.isPending}
                  aria-label={`Cancel reservation for ${label(r)}`}
                  onClick={() => cancelOne(r)}
                >
                  Cancel reservation
                </Button>
              </Box>
            ))}
          </Box>
        )}
      </LibraryListSection>
    </Box>
  );
}
