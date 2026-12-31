/**
 * Read-only history of every attempt for one learner and unit (FR-009): each
 * attempt keeps its own identity, policy snapshot and immutable component
 * outcomes. There is no edit or delete action anywhere in this list, and no
 * overall result is computed here (the server derives it, FR-008).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { CompetencyAttempt } from './competency-contract';
import { shortRef } from './competency-copy';

export interface AttemptHistoryProps {
  attempts: CompetencyAttempt[];
  selectedId: string | null;
  onSelect: (attempt: CompetencyAttempt) => void;
  /** Shown when the history read is unavailable (only this session's attempts are listed). */
  partial: boolean;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function AttemptHistory({ attempts, selectedId, onSelect, partial }: AttemptHistoryProps) {
  const ordered = [...attempts].sort((a, b) => b.attempt_no - a.attempt_no);
  return (
    <Box component="section" aria-label="Attempts">
      <Typography variant="subtitle2" component="h3">Attempts</Typography>
      {partial && (
        <Typography variant="body2" color="text.secondary">
          The full attempt history is not available. Only attempts opened in this session are shown.
        </Typography>
      )}
      {ordered.length === 0 ? (
        !partial && (
          <Typography variant="body2" color="text.secondary">No attempt has been opened for this unit yet.</Typography>
        )
      ) : (
        <List dense disablePadding>
          {ordered.map((attempt) => (
            <ListItem key={attempt.id} disableGutters sx={{ display: 'block', py: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Attempt {attempt.attempt_no}</Typography>
                <Typography variant="body2" color="text.secondary">{formatWhen(attempt.opened_at)}</Typography>
                {attempt.appeal_state !== 'none' && <Chip size="small" label={`Appeal: ${attempt.appeal_state}`} />}
                <Button
                  size="small"
                  onClick={() => onSelect(attempt)}
                  aria-pressed={selectedId === attempt.id}
                  sx={{ minHeight: 48 }}
                >
                  {selectedId === attempt.id ? 'Selected' : 'Select'}
                </Button>
              </Stack>
              {attempt.support_offered && (
                <Typography variant="body2">Support offered: {attempt.support_offered}</Typography>
              )}
              {attempt.outcomes.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No component outcome recorded yet. This is not a result.
                </Typography>
              ) : (
                <Box component="ul" sx={{ m: 0, pl: 3 }}>
                  {attempt.outcomes.map((o) => (
                    <Typography component="li" variant="body2" key={o.id}>
                      {o.component_key}: {o.value} ({o.evidence_form}
                      {o.accommodation_id ? ', approved accommodation' : ''}) by assessor {shortRef(o.assessor_staff_id)}
                    </Typography>
                  ))}
                </Box>
              )}
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
