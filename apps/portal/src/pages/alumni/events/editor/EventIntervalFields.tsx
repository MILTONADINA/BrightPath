/**
 * US-46.1: school-local start and end with an explicit time-zone line and a
 * DST/ambiguity resolver. Native date and time inputs keep keyboard entry and
 * a text equivalent; the zone is the school's, never the browser's.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { intervalLine } from './alumniEventEditorCopy';
import { intervalProblem, zoneLabel, type LocalTimeCode } from './alumniEventLocalTime';

export interface IntervalValue {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}

interface Props {
  value: IntervalValue;
  timezone: string | null;
  /** The interval code the server returned on the last save or publish. */
  serverIntervalCode: string | null;
  disabled?: boolean;
  onChange: (field: keyof IntervalValue, next: string) => void;
}

const CLOCK_CHANGE: ReadonlySet<LocalTimeCode> = new Set(['local_time_dst_gap', 'local_time_dst_overlap']);

function joined(date: string, time: string): string {
  return date ? (time ? `${date}T${time}` : date) : '';
}

export function EventIntervalFields({ value, timezone, serverIntervalCode, disabled, onChange }: Props) {
  const localStart = joined(value.startDate, value.startTime);
  const localEnd = joined(value.endDate, value.endTime);
  const touched = Boolean(value.startDate || value.endDate);
  const localCode = touched ? intervalProblem(localStart, localEnd, timezone) : null;
  const code = serverIntervalCode ?? localCode;
  const line = intervalLine(code);
  const clockChange = code ? CLOCK_CHANGE.has(code as LocalTimeCode) : false;

  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component="legend" variant="subtitle1" sx={{ fontWeight: 600 }}>
        When
      </Typography>
      <Box
        role="note"
        aria-label="School time zone"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}
      >
        <ScheduleIcon fontSize="small" aria-hidden />
        <Typography variant="body2">
          {timezone
            ? `Times are in your school's time zone: ${zoneLabel(timezone)}.`
            : "Your school's time zone is not set. You can save a draft, but it cannot be published until an administrator sets the time zone."}
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <TextField
          type="date"
          label="Start date"
          value={value.startDate}
          disabled={disabled}
          required
          onChange={(e) => onChange('startDate', e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="time"
          label="Start time"
          value={value.startTime}
          disabled={disabled}
          required
          helperText="24-hour time, for example 18:00"
          onChange={(e) => onChange('startTime', e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
        <TextField
          type="date"
          label="End date"
          value={value.endDate}
          disabled={disabled}
          required
          onChange={(e) => onChange('endDate', e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="time"
          label="End time"
          value={value.endTime}
          disabled={disabled}
          required
          helperText="24-hour time, for example 21:00"
          onChange={(e) => onChange('endTime', e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
      </Box>
      {line && (
        <Alert severity={serverIntervalCode ? 'error' : 'warning'} role="alert" data-testid="interval-problem">
          {line}
          {clockChange && (
            <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
              BrightPath never picks one of the two clock readings for you. Move the start or end to a
              time that happens exactly once on that day.
            </Box>
          )}
        </Alert>
      )}
    </Box>
  );
}
