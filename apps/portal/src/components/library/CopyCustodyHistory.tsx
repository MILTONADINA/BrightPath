/**
 * FR-006 custody history of one copy (GET /library/copies/:id/custody): the
 * append-only transitions, newest first, each with its custody version and the
 * condition recorded at that moment. Nothing is derived from dates.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useLibraryCopyCustody } from '@/hooks/useLibraryReads';
import { copyConditionLabel, type LibraryCopy } from '@/lib/api/library/copies-licences';
import { formatLibraryInstant } from '@/lib/api/library/library-request';
import { LibraryListSection } from './LibraryListSection';
import { LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

const EVENT_LABEL: Record<string, string> = {
  registered: 'Registered',
  on_loan: 'Lent out',
  returned: 'Returned',
  lost: 'Recorded as lost',
  damaged: 'Recorded as damaged',
  restored: 'Restored to circulation',
  retired: 'Retired',
};

export function CopyCustodyHistory({ copies }: { copies: LibraryCopy[] }) {
  const [copyId, setCopyId] = useState('');
  const history = useLibraryCopyCustody(copyId || null);

  return (
    <Box component="section" aria-labelledby="copy-custody-heading" sx={{ display: 'grid', gap: 1.5 }}>
      <Typography id="copy-custody-heading" component="h3" variant="subtitle1">
        Custody history
      </Typography>
      <TextField
        select
        label="Copy"
        value={copyId}
        onChange={(e) => setCopyId(e.target.value)}
        helperText={copies.length === 0 ? 'No copies are loaded on this screen.' : 'Choose a copy to see every custody change.'}
      >
        {copies.map((c) => (
          <MenuItem key={c.id} value={c.id} sx={LIBRARY_WRAP_SX}>
            {c.copy_identifier}
          </MenuItem>
        ))}
      </TextField>
      {copyId && (
        <LibraryListSection
          query={history}
          copy={{
            loading: 'Loading custody history',
            errorTitle: 'The custody history could not be loaded',
            empty: 'No custody changes are recorded for this copy',
            loadMore: 'Load earlier changes',
            loadingMore: 'Loading earlier changes',
            partial: (shown, total) => `Showing ${shown} of ${total} custody changes.`,
          }}
        >
          {(rows) => (
            <Box component="ol" aria-label="Custody changes" sx={{ m: 0, pl: 3, display: 'grid', gap: 0.5 }}>
              {rows.map((t) => (
                <li key={t.id}>
                  <Typography variant="body2" sx={LIBRARY_WRAP_SX}>
                    {`Version ${t.version}: ${EVENT_LABEL[t.event] ?? t.event}, condition ${copyConditionLabel(t.condition).toLowerCase()}`}
                  </Typography>
                  <Typography variant="caption">{formatLibraryInstant(t.created_at)}</Typography>
                </li>
              ))}
            </Box>
          )}
        </LibraryListSection>
      )}
    </Box>
  );
}
