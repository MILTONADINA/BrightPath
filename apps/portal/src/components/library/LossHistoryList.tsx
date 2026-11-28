/**
 * FR-006 loss record history: every append-only version returned to this
 * screen, grouped by record, with the record state as text plus icon (pending
 * review, reviewed, corrected). Labels come only from recorded facts.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import EditNoteIcon from '@mui/icons-material/EditNote';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import {
  groupLossFacts,
  lossKindLabel,
  lossRecordState,
  lossStateLabel,
  type LibraryLossFact,
  type LossRecordState,
} from '@/lib/api/library/losses';
import { formatLibraryInstant } from '@/lib/api/library/library-request';
import type { LossSelection } from './LossReviewPanel';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

function StateIcon({ state }: { state: LossRecordState }) {
  if (state === 'pending_review') return <HourglassEmptyIcon fontSize="small" aria-hidden="true" />;
  if (state === 'corrected') return <EditNoteIcon fontSize="small" aria-hidden="true" />;
  return <TaskAltIcon fontSize="small" aria-hidden="true" />;
}

function versionLine(fact: LibraryLossFact): string {
  const v = fact.version;
  const replaced = fact.supersedes_version ?? v - 1;
  if (fact.event === 'recorded') {
    return fact.kind === 'lost' ? `Version ${v}: recorded as lost` : `Version ${v}: recorded as damaged`;
  }
  if (fact.event === 'reviewed') {
    return fact.decision === 'dismissed' ? `Version ${v}: reviewed and dismissed` : `Version ${v}: reviewed and confirmed`;
  }
  if (fact.event === 'corrected') {
    return fact.kind === 'lost'
      ? `Version ${v}: corrected to lost, replacing version ${replaced}`
      : `Version ${v}: corrected to damaged, replacing version ${replaced}`;
  }
  return `Version ${v}`;
}

export function LossHistoryList(props: {
  facts: LibraryLossFact[];
  onSelect: (selection: LossSelection) => void;
  /** Accessible list name; the server list and the session list differ. */
  label?: string;
}) {
  const groups = groupLossFacts(props.facts);
  if (groups.length === 0) {
    return <Typography role="status">No loss or damage records on this screen yet</Typography>;
  }
  return (
    <Box component="ul" aria-label={props.label ?? 'Loss and damage records'} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5 }}>
      {groups.map(({ lossId, facts }) => {
        const latest = facts[0];
        const state = lossRecordState(latest);
        return (
          <Paper component="li" key={lossId} variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <StateIcon state={state} />
              <Typography component="span" fontWeight={600}>
                {lossKindLabel(latest.kind)}
              </Typography>
              <Typography component="span">{lossStateLabel(state)}</Typography>
            </Box>
            <Typography variant="body2" sx={LIBRARY_WRAP_SX}>{`Loss reference: ${lossId}`}</Typography>
            <Box component="ol" aria-label="Versions" sx={{ m: 0, pl: 3 }}>
              {facts.map((fact) => (
                <li key={fact.version}>
                  <Typography variant="body2" sx={LIBRARY_WRAP_SX}>{versionLine(fact)}</Typography>
                  {fact.reason && <Typography variant="body2" sx={LIBRARY_WRAP_SX}>{`Reason: ${fact.reason}`}</Typography>}
                  {fact.note && <Typography variant="body2" sx={LIBRARY_WRAP_SX}>{`Note: ${fact.note}`}</Typography>}
                  {fact.created_at && <Typography variant="caption">{formatLibraryInstant(fact.created_at)}</Typography>}
                </li>
              ))}
            </Box>
            <Button
              variant="outlined"
              sx={{ ...LIBRARY_TARGET_SX, justifySelf: 'start' }}
              aria-label={`Review or correct record ${lossId}`}
              onClick={() => props.onSelect({ lossId, version: latest.version })}
            >
              Review or correct
            </Button>
          </Paper>
        );
      })}
    </Box>
  );
}
