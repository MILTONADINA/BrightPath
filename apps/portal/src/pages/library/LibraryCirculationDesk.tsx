/**
 * FR-006 Circulation desk (features/feature-23-library.md, Screen Requirements):
 * checkout, return and reservation panels with the conflict, success and
 * "already returned" states, plus loading, empty, partial, error with request
 * id, offline, stale and denied for the copy and licence lists the desk reads.
 * Large targets and a visible offline state because desks share devices.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryCopies, useLibraryLicences } from '@/hooks/useLibraryCopiesLicences';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { DeskCheckoutPanel } from '@/components/library/DeskCheckoutPanel';
import { DeskReturnPanel } from '@/components/library/DeskReturnPanel';
import { DeskReservationPanel } from '@/components/library/DeskReservationPanel';
import {
  LibraryDeniedAlert,
  LibraryLoadError,
  LibraryLoadingRows,
  LibraryNote,
  LibraryOfflineBanner,
  LibraryStaleNotice,
} from '@/components/library/LibraryViewStates';
import { LIBRARY_TARGET_SX } from '@/components/library/LibraryViewStates.helpers';

export default function LibraryCirculationDesk() {
  const online = useOnlineStatus();
  const copies = useLibraryCopies();
  const licences = useLibraryLicences();
  const copyRows = copies.data?.pages.flatMap((page) => page.rows) ?? [];
  const licenceRows = licences.data?.pages.flatMap((page) => page.rows) ?? [];
  const lendable = copyRows.filter((c) => c.status === 'available');
  const copyFailure = copies.error ? classifyLibraryError(copies.error, online) : null;
  const licenceFailure = licences.error ? classifyLibraryError(licences.error, online) : null;
  const denied = copyFailure?.kind === 'denied';
  const stale = (copyFailure && copies.data) || (licenceFailure && licences.data);
  const reload = () => {
    void copies.refetch();
    void licences.refetch();
  };

  return (
    <Box component="section" aria-labelledby="library-desk-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="library-desk-heading" component="h1" variant="h5">
        Circulation desk
      </Typography>
      {!online && <LibraryOfflineBanner />}

      {copies.isPending && !copyFailure && <LibraryLoadingRows label="Loading the desk" />}
      {denied && <LibraryDeniedAlert />}
      {copyFailure && !denied && !copies.data && (
        <LibraryLoadError title="The desk could not load copies" requestId={copyFailure.requestId} onRetry={reload} />
      )}
      {stale && <LibraryStaleNotice onReload={reload} />}
      {licenceFailure && !licences.data && licenceFailure.kind !== 'denied' && !denied && (
        <LibraryNote>Licences could not be loaded, so only copies can be reserved right now.</LibraryNote>
      )}

      {!denied && copies.data && (
        <>
          {copyRows.length === 0 && <Typography role="status">No copies registered yet</Typography>}
          {copies.hasNextPage && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <LibraryNote>{`Showing the first ${copyRows.length} copies. Load more to choose others.`}</LibraryNote>
              <Button
                variant="outlined"
                sx={LIBRARY_TARGET_SX}
                disabled={!online || copies.isFetchingNextPage}
                onClick={() => void copies.fetchNextPage()}
              >
                {copies.isFetchingNextPage ? 'Loading more copies' : 'Load more copies'}
              </Button>
            </Box>
          )}
          <DeskCheckoutPanel copies={lendable} />
          <Divider />
        </>
      )}
      {/* A return never depends on the copy list, so it stays usable when that list fails. */}
      {!denied && <DeskReturnPanel />}
      {!denied && copies.data && (
        <>
          <Divider />
          <DeskReservationPanel copies={lendable} licences={licenceRows} />
        </>
      )}
    </Box>
  );
}
