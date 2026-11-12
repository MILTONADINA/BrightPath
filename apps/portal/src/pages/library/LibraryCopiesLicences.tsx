/**
 * FR-006 Copies and licences view (features/feature-23-library.md, Screen
 * Requirements). Copy list with condition and custody, licence list with seat
 * limit and expiry, register and retire actions, and the full state set:
 * loading, empty, partial, error with request id, offline, stale, denied,
 * conflict (stale custody version) and success.
 *
 * OPEN QUESTION (FR-006): there is no custody-history read route, so the view
 * shows the current custody status and version only.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryCatalogue } from '@/hooks/useLibraryCatalogue';
import { useLibraryCopies, useLibraryLicences } from '@/hooks/useLibraryCopiesLicences';
import type { LibraryCopy } from '@/lib/api/library/copies-licences';
import { LibraryListSection } from '@/components/library/LibraryListSection';
import { LibraryCopiesTable } from '@/components/library/LibraryCopiesTable';
import { LibraryLicencesTable } from '@/components/library/LibraryLicencesTable';
import { RegisterCopyDialog, RetireCopyDialog } from '@/components/library/LibraryCopyDialogs';
import { RegisterLicenceDialog } from '@/components/library/LibraryLicenceDialog';
import {
  LIBRARY_TARGET_SX,
  LibraryNotAvailable,
  LibraryOfflineBanner,
  LibraryOutcome,
} from '@/components/library/LibraryViewStates';

export default function LibraryCopiesLicences() {
  const online = useOnlineStatus();
  const copies = useLibraryCopies();
  const licences = useLibraryLicences();
  const catalogue = useLibraryCatalogue();
  const titles = catalogue.data?.pages.flatMap((page) => page.titles) ?? [];
  const [registerCopyOpen, setRegisterCopyOpen] = useState(false);
  const [registerLicenceOpen, setRegisterLicenceOpen] = useState(false);
  const [retiring, setRetiring] = useState<LibraryCopy | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const done = (close: () => void) => (message: string) => {
    close();
    setSuccess(message);
  };

  return (
    <Box
      component="section"
      aria-labelledby="library-copies-heading"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography id="library-copies-heading" component="h1" variant="h5">
        Copies and licences
      </Typography>

      {!online && <LibraryOfflineBanner />}
      {success && <LibraryOutcome tone="success" title="Saved">{success}</LibraryOutcome>}

      <Box component="section" aria-labelledby="library-copies-list-heading" sx={{ display: 'grid', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, justifyContent: 'space-between' }}>
          <Typography id="library-copies-list-heading" component="h2" variant="h6">
            Physical copies
          </Typography>
          <Button
            variant="contained"
            sx={LIBRARY_TARGET_SX}
            disabled={!online}
            onClick={() => {
              setSuccess(null);
              setRegisterCopyOpen(true);
            }}
          >
            Register a copy
          </Button>
        </Box>
        <LibraryListSection
          query={copies}
          copy={{
            loading: 'Loading copies',
            errorTitle: 'The copies could not be loaded',
            empty: 'No copies registered yet',
            loadMore: 'Load more copies',
            loadingMore: 'Loading more copies',
            partial: (shown, total) => `Showing ${shown} of ${total} copies.`,
          }}
        >
          {(rows) => (
            <LibraryCopiesTable
              rows={rows}
              actionsDisabled={!online}
              onRetire={(copy) => {
                setSuccess(null);
                setRetiring(copy);
              }}
            />
          )}
        </LibraryListSection>
        <LibraryNotAvailable title="Custody history is not available yet">
          Each copy shows its current custody status and version. The full history of custody
          changes cannot be shown on this screen yet.
        </LibraryNotAvailable>
      </Box>

      <Box component="section" aria-labelledby="library-licences-list-heading" sx={{ display: 'grid', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, justifyContent: 'space-between' }}>
          <Typography id="library-licences-list-heading" component="h2" variant="h6">
            Digital licences
          </Typography>
          <Button
            variant="contained"
            sx={LIBRARY_TARGET_SX}
            disabled={!online}
            onClick={() => {
              setSuccess(null);
              setRegisterLicenceOpen(true);
            }}
          >
            Register a licence
          </Button>
        </Box>
        <LibraryListSection
          query={licences}
          copy={{
            loading: 'Loading licences',
            errorTitle: 'The licences could not be loaded',
            empty: 'No licences registered yet',
            loadMore: 'Load more licences',
            loadingMore: 'Loading more licences',
            partial: (shown, total) => `Showing ${shown} of ${total} licences.`,
          }}
        >
          {(rows) => <LibraryLicencesTable rows={rows} />}
        </LibraryListSection>
      </Box>

      {registerCopyOpen && (
        <RegisterCopyDialog
          open
          titles={titles}
          onClose={() => setRegisterCopyOpen(false)}
          onDone={done(() => setRegisterCopyOpen(false))}
        />
      )}
      {registerLicenceOpen && (
        <RegisterLicenceDialog
          open
          onClose={() => setRegisterLicenceOpen(false)}
          onDone={done(() => setRegisterLicenceOpen(false))}
        />
      )}
      <RetireCopyDialog
        copy={retiring}
        onClose={() => setRetiring(null)}
        onDone={done(() => setRetiring(null))}
        onReload={() => void copies.refetch()}
      />
    </Box>
  );
}
