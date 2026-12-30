/**
 * Proposal versions for one project (FR-004 / US-77.2). Every version is kept
 * and readable, including superseded ones; the exact version is read through
 * GET /university/research/:id/proposal-versions/:version on demand.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import {
  fetchProposalVersion,
  type ResearchProposalVersionView,
} from '@/lib/api/university/research-supervision';
import { parseResearchError, type ResearchApiError } from './research-error.helper';
import { ResearchEmptyState, ResearchErrorAlert } from './ResearchStates';
import { formatSchoolDate } from './ProgressCheckInForm.helpers';

const TRANSITION_LABEL: Record<string, string> = {
  submitted: 'Submitted',
  approved: 'Approved (not ethics approval)',
  revision_required: 'Revision required',
  rejected: 'Rejected',
  referred_for_ethics: 'Referred for ethics review',
  superseded: 'Superseded',
};

function transitionLabel(value: string): string {
  return TRANSITION_LABEL[value] ?? value.replace(/_/g, ' ');
}

export function ProposalVersionList({ projectId, versions }: { projectId: string; versions: ResearchProposalVersionView[] }) {
  const [exact, setExact] = useState<ResearchProposalVersionView | null>(null);
  const [error, setError] = useState<ResearchApiError | null>(null);
  const current = versions.length > 0 ? versions[versions.length - 1].version : null;

  const open = async (version: number) => {
    setError(null);
    try {
      setExact(await fetchProposalVersion(projectId, version));
    } catch (caught) {
      setExact(null);
      setError(parseResearchError(caught));
    }
  };

  if (versions.length === 0) {
    return <ResearchEmptyState title="No proposal version exists yet" body="Supervision and review wait for a proposal version." />;
  }

  return (
    <Box>
      <List dense aria-label="Proposal versions">
        {[...versions].reverse().map((item) => (
          <ListItem
            key={item.id}
            disableGutters
            secondaryAction={
              <Button size="small" onClick={() => void open(item.version)} aria-label={`Read version ${item.version}`}>
                Read
              </Button>
            }
          >
            <ListItemText
              primary={
                <Box component="span" sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span>Version {item.version}</span>
                  <Chip size="small" label={item.version === current ? 'Current' : 'Superseded'} variant={item.version === current ? 'filled' : 'outlined'} />
                  {item.provenance === 'IMPORTED' ? <Chip size="small" variant="outlined" label="Imported" /> : null}
                </Box>
              }
              secondary={`${transitionLabel(item.transition)} · recorded ${formatSchoolDate(item.recorded_at)}`}
            />
          </ListItem>
        ))}
      </List>
      {error ? <ResearchErrorAlert error={error} title="Could not read that version" /> : null}
      {exact ? (
        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }} aria-live="polite">
          <Typography variant="subtitle2" component="h4">
            Version {exact.version}
          </Typography>
          <Typography variant="body2">Transition: {transitionLabel(exact.transition)}</Typography>
          <Typography variant="body2">Provenance: {exact.provenance === 'IMPORTED' ? 'Imported' : 'Authored in BrightPath'}</Typography>
          <Typography variant="body2">Recorded: {formatSchoolDate(exact.recorded_at)}</Typography>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
            Content digest: {exact.content_digest}
          </Typography>
        </Box>
      ) : null}
    </Box>
  );
}
