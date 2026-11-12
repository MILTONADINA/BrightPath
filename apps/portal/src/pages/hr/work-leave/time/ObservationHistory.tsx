/**
 * Observation list with correction history (FR-005, US-43.3). Each original
 * observation stays visible; its corrections follow it in order. Only the
 * latest version of a chain can be corrected (the backend answers
 * WORK_LEAVE.VERSION.STALE for an already-corrected one).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { correctionChains, type WorkLeaveObservation } from '@/lib/api/work-leave/time';
import { TARGET_SX, channelLabel, uncertaintyLabel } from './timeCopy';

function formatInstant(iso: string): string {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString() : iso;
}

function stateLabel(state: string): string {
  if (state === 'ACCEPTED') return 'Accepted';
  if (state === 'DISPUTED') return 'Disputed';
  if (state === 'GAP') return 'Observation gap (unresolved)';
  return 'Recorded';
}

function ObservationLine({ o, superseded }: { o: WorkLeaveObservation; superseded: boolean }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {o.direction === 'OUT' ? 'Clock out' : 'Clock in'} at {formatInstant(o.observed_at)}
        {superseded ? ' (corrected, kept for history)' : ''}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Source: {channelLabel(o.source)} · Time uncertainty: {uncertaintyLabel(o.uncertainty_seconds)} · Status:{' '}
        {stateLabel(o.state)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Entered by: {o.entered_by} · Recorded {formatInstant(o.recorded_at)}
      </Typography>
      {o.entry_reason ? (
        <Typography variant="body2" color="text.secondary">
          Source and reason: {o.entry_reason}
        </Typography>
      ) : null}
    </Box>
  );
}

interface ObservationHistoryProps {
  observations: readonly WorkLeaveObservation[];
  /** When set, the latest version of each chain offers a correction. */
  onCorrect?: (latest: WorkLeaveObservation) => void;
  disabled?: boolean;
}

export default function ObservationHistory({ observations, onCorrect, disabled }: ObservationHistoryProps) {
  if (observations.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No observation recorded.
      </Typography>
    );
  }
  const chains = correctionChains(observations);
  return (
    <List dense disablePadding aria-label="Observations and correction history">
      {chains.map((chain) => {
        const latest = chain[chain.length - 1];
        return (
          <ListItem key={chain[0].id} disableGutters sx={{ display: 'block', py: 1 }}>
            <ObservationLine o={chain[0]} superseded={chain.length > 1} />
            {chain.length > 1 ? (
              <Box
                component="section"
                aria-label="Correction history"
                sx={{ mt: 1, pl: 2, borderLeft: 2, borderColor: 'divider' }}
              >
                <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <HistoryOutlined fontSize="small" aria-hidden /> Correction history
                </Typography>
                {chain.slice(1).map((c, i) => (
                  <Box key={c.id} sx={{ mt: 0.5 }}>
                    <ObservationLine o={c} superseded={i < chain.length - 2} />
                  </Box>
                ))}
              </Box>
            ) : null}
            {onCorrect ? (
              <Button
                size="small"
                variant="text"
                sx={{ ...TARGET_SX, mt: 0.5 }}
                disabled={disabled}
                onClick={() => onCorrect(latest)}
              >
                Correct this entry
              </Button>
            ) : null}
          </ListItem>
        );
      })}
    </List>
  );
}
