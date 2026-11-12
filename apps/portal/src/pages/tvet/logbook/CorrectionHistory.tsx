/**
 * Correction history (US-92.4 "Correction keeps prior attribution"). A
 * correction appends a superseding entry; each prior version is listed with
 * the attestations recorded against it, which stay attributable.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useLogbookClaimState } from '@/hooks/useTvet/logbookAttest';
import type { LogbookHistoryRow } from './logbook-wire-types';
import { correctionChain } from './logbook-view-helpers';

function PriorAttribution({ entryId }: { entryId: string }) {
  const claim = useLogbookClaimState(entryId);
  if (claim.isLoading) return <Skeleton width={240} />;
  if (claim.isError || !claim.data) {
    return (
      <Typography variant="caption" color="text.secondary">
        Attribution for this version could not be loaded.
      </Typography>
    );
  }
  const parts = [
    claim.data.learner_attested ? 'attested by the learner' : 'not attested by the learner',
    claim.data.supervisor_attested ? 'attested by a supervisor' : 'not attested by a supervisor',
  ];
  return (
    <Typography variant="caption" data-testid={`prior-attribution-${entryId}`}>
      Version {claim.data.entry_version}: {parts.join('; ')}. These records are kept.
    </Typography>
  );
}

interface CorrectionHistoryProps {
  entryId: string;
  rows: LogbookHistoryRow[] | undefined;
  /** The history read failed or is not available to this role. */
  unavailable: boolean;
  loading: boolean;
}

export function CorrectionHistory({ entryId, rows, unavailable, loading }: CorrectionHistoryProps) {
  const [open, setOpen] = useState(false);
  if (loading) return <Skeleton width={160} />;
  if (unavailable) {
    return (
      <Typography variant="caption" color="text.secondary">
        Correction history is not available to you.
      </Typography>
    );
  }
  const chain = correctionChain(rows, entryId);
  if (chain.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary">
        No earlier versions.
      </Typography>
    );
  }
  return (
    <Box>
      <Button
        size="small"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`history-${entryId}`}
      >
        {open ? 'Hide' : 'Show'} {chain.length} earlier {chain.length === 1 ? 'version' : 'versions'}
      </Button>
      {open && (
        <List id={`history-${entryId}`} dense>
          {chain.map((prior) => (
            <ListItem key={prior.id} sx={{ display: 'block', borderLeft: 2, borderColor: 'divider', pl: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Superseded entry dated {prior.entry_date}
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {prior.activities_description}
              </Typography>
              <PriorAttribution entryId={prior.id} />
            </ListItem>
          ))}
        </List>
      )}
      {open && chain.length > 0 && (
        <Alert severity="info" sx={{ mt: 1 }} role="status">
          Attestations on earlier versions do not count for the current version.
        </Alert>
      )}
    </Box>
  );
}
