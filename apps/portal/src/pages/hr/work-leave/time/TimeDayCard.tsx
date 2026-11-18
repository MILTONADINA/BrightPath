/**
 * One day of the time view (FR-004, US-43.3). Scheduled work, observed
 * capture, approved timesheet and leave are distinct rows; none is derived
 * from another. A scheduled day without an accepted observation shows
 * "Time evidence unresolved" (text plus icon); no wording ever calls it absence.
 */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import HelpOutline from '@mui/icons-material/HelpOutline';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import { correctionChains, type WorkLeaveDay, type WorkLeaveObservation } from '@/lib/api/work-leave/time';
import ObservationHistory from './ObservationHistory';
import { TARGET_SX, UNRESOLVED_EXPLANATION, dayStateCopy } from './timeCopy';

function StateIcon({ state }: { state: string }) {
  switch (state) {
    case 'OBSERVED':
      return <CheckCircleOutline aria-hidden color="success" />;
    case 'DISPUTED':
      return <ReportProblemOutlined aria-hidden color="warning" />;
    case 'LEAVE':
      return <EventAvailableOutlined aria-hidden color="info" />;
    case 'NOT_SCHEDULED':
      return <RemoveCircleOutline aria-hidden color="disabled" />;
    default:
      return <HelpOutline aria-hidden color="warning" />;
  }
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      role="row"
      sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' }, gap: 1, py: 1, borderTop: 1, borderColor: 'divider' }}
    >
      <Typography role="rowheader" variant="body2" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Box role="cell">{children}</Box>
    </Box>
  );
}

interface TimeDayCardProps {
  day: WorkLeaveDay;
  /** True only when the backend reports the manual capability. */
  manualAvailable: boolean;
  disabled: boolean;
  onAddManual: (day: WorkLeaveDay) => void;
  onCorrect: (day: WorkLeaveDay, latest: WorkLeaveObservation) => void;
}

export default function TimeDayCard({ day, manualAvailable, disabled, onAddManual, onCorrect }: TimeDayCardProps) {
  const copy = dayStateCopy(day.state);
  const needsEvidence = day.state === 'TIME_EVIDENCE_UNRESOLVED' || day.state === 'DISPUTED';
  const headingId = `work-leave-day-${day.date}`;
  return (
    <Paper component="section" variant="outlined" aria-labelledby={headingId} sx={{ p: 2 }} data-testid={`time-day-${day.date}`}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 1 }}>
        <Typography id={headingId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {day.date}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} data-testid="time-day-status" data-state={day.state}>
          <StateIcon state={day.state} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {copy.label}
          </Typography>
        </Stack>
      </Stack>
      {day.state === 'TIME_EVIDENCE_UNRESOLVED' ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {UNRESOLVED_EXPLANATION}
        </Typography>
      ) : null}
      <Box role="table" aria-label={`Time records for ${day.date}`}>
        <Row label="Scheduled">
          <Typography variant="body2">{day.scheduled ? 'Scheduled to work' : 'No scheduled work'}</Typography>
        </Row>
        <Row label="Observed">
          <ObservationHistory observations={day.observations} disabled={disabled} />
        </Row>
        <Row label="Approved timesheet">
          <Typography variant="body2" color="text.secondary">
            Not shown in this view. Approved timesheets are decided on the timesheet approval screen.
          </Typography>
        </Row>
        <Row label="Leave">
          <Typography variant="body2">{day.state === 'LEAVE' ? 'Approved leave' : 'No approved leave'}</Typography>
        </Row>
      </Box>
      {needsEvidence && manualAvailable ? (
        <Button variant="outlined" sx={{ ...TARGET_SX, mt: 1 }} disabled={disabled} onClick={() => onAddManual(day)}>
          Add manual entry
        </Button>
      ) : null}
      {manualAvailable
        ? correctionChains(day.observations).map((chain) => {
            const latest = chain[chain.length - 1];
            return (
              <Button
                key={latest.id}
                size="small"
                variant="text"
                sx={{ ...TARGET_SX, mt: 0.5 }}
                disabled={disabled}
                onClick={() => onCorrect(day, latest)}
              >
                Correct this entry
              </Button>
            );
          })
        : null}
    </Paper>
  );
}
