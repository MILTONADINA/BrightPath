/**
 * Feature 43 "Time" day view (FR-004, FR-005, US-43.3).
 *
 * Shows Scheduled, Observed, Approved timesheet and Leave as distinct rows per
 * day. A scheduled day without an accepted observation shows "Time evidence
 * unresolved"; the screen never labels a day as absence. "Add manual entry"
 * appears only when the backend capture capabilities read reports MANUAL.
 *
 * States: loading, empty, error (distinct from empty), denied, offline
 * (connected-only; nothing saved locally), conflict (a stale correction) and
 * indeterminate (a manual entry whose outcome is unknown; see the dialog).
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { workLeaveDayRangeValid, type WorkLeaveDay, type WorkLeaveObservation } from '@/lib/api/work-leave/time';
import { OfflineBanner } from '../assessments/WorkLeaveStatus';
import { useOnlineStatus } from '../assessments/WorkLeaveStatus.helpers';
import ManualEntryDialog from './ManualEntryDialog';
import TimeDayCard from './TimeDayCard';
import { TimeDeniedState, TimeInlineError } from './TimeStatus';
import { PRIVACY_COPY, TARGET_SX, type TimeError } from './timeCopy';
import { useTimeDays } from './useTimeDays';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DialogTarget {
  day: WorkLeaveDay;
  correcting: WorkLeaveObservation | null;
}

export default function TimeDayViewPage() {
  const online = useOnlineStatus();
  const days = useTimeDays();
  const [staffId, setStaffId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [target, setTarget] = useState<DialogTarget | null>(null);
  const [notice, setNotice] = useState<'saved' | 'conflict' | null>(null);
  const [manualDenied, setManualDenied] = useState<TimeError | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const staffValid = UUID.test(staffId.trim());
  const schoolValid = schoolId.trim() === '' || UUID.test(schoolId.trim());
  const rangeValid = workLeaveDayRangeValid(from, to);
  const formValid = staffValid && schoolValid && rangeValid;
  const busy = days.state.status === 'loading';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!formValid || !online || busy) return;
    setNotice(null);
    setManualDenied(null);
    void days.load({
      staff_id: staffId.trim(),
      from,
      to,
      organization_id: schoolId.trim() ? schoolId.trim() : null,
    });
  };

  const saved = () => {
    setTarget(null);
    setNotice('saved');
    void days.reload();
    headingRef.current?.focus();
  };

  if (days.state.status === 'denied') {
    return (
      <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
        <TimeDeniedState title="Time evidence is not available to you" error={days.state.error} />
      </Box>
    );
  }

  const view = days.state.status === 'ready' ? days.state.view : null;
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">
          Time
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Scheduled work, observed time, approved timesheets and leave are separate records. A missing or failed
          clock event is unresolved evidence, never a finding of misconduct. {PRIVACY_COPY}
        </Typography>
        {!online ? <OfflineBanner /> : null}

        <Paper component="form" variant="outlined" onSubmit={submit} noValidate sx={{ p: 2 }} aria-label="Choose staff and dates">
          <Stack spacing={2} direction={{ xs: 'column', md: 'row' }}>
            <TextField label="Staff ID" required value={staffId} onChange={(e) => setStaffId(e.target.value)}
              error={staffId !== '' && !staffValid} helperText="The staff record identifier" />
            <TextField label="School ID" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}
              error={!schoolValid} helperText="Needed to check whether manual entry is permitted" />
            <TextField type="date" label="From" required value={from} onChange={(e) => setFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" label="To" required value={to} onChange={(e) => setTo(e.target.value)}
              error={from !== '' && to !== '' && !rangeValid}
              helperText="At most 31 days" slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <Button type="submit" variant="contained" disabled={!formValid || !online || busy} sx={{ ...TARGET_SX, mt: 2 }}>
            Show days
          </Button>
        </Paper>

        {notice === 'saved' ? (
          <Alert severity="success" role="status">
            The manual entry was saved. The original observation is kept for history.
          </Alert>
        ) : null}
        {manualDenied ? <TimeInlineError error={manualDenied} /> : null}
        {notice === 'conflict' ? (
          <Alert severity="warning" role="alert">
            That entry already had a correction. The day was reloaded; correct the latest version.
          </Alert>
        ) : null}

        <Typography variant="h6" component="h2" tabIndex={-1} ref={headingRef}>
          Days
        </Typography>
        {days.state.status === 'idle' ? (
          <Typography variant="body2" color="text.secondary">Choose a staff member and dates to see their days.</Typography>
        ) : null}
        {busy ? <CircularProgress aria-label="Loading days" /> : null}
        {days.state.status === 'error' ? (
          <TimeInlineError
            error={days.state.error}
            action={<Button color="inherit" sx={TARGET_SX} disabled={!online} onClick={() => void days.reload()}>Retry</Button>}
          />
        ) : null}
        {view && view.days.length === 0 ? (
          <Typography data-testid="time-empty">No days to show for this range.</Typography>
        ) : null}
        {view && view.days.length > 0 && !days.manualAvailable ? (
          <Typography variant="body2" color="text.secondary">
            Manual entry is not offered here. It appears only when this school permits it for you.
          </Typography>
        ) : null}
        {view
          ? view.days.map((day) => (
              <TimeDayCard key={day.date} day={day} manualAvailable={days.manualAvailable} disabled={!online}
                onAddManual={(d) => setTarget({ day: d, correcting: null })}
                onCorrect={(d, latest) => setTarget({ day: d, correcting: latest })} />
            ))
          : null}
      </Stack>

      <ManualEntryDialog
        open={!!target}
        staffId={view?.staff_id ?? staffId.trim()}
        workDate={target?.day.date ?? ''}
        correcting={target?.correcting ?? null}
        dayObservations={target?.day.observations ?? []}
        online={online}
        onClose={(unconfirmed) => {
          setTarget(null);
          if (unconfirmed) void days.reload();
        }}
        onSaved={saved}
        onConflict={() => {
          setTarget(null);
          setNotice('conflict');
          void days.reload();
        }}
        onDenied={(error) => {
          setTarget(null);
          setManualDenied(error);
          days.revokeManual();
        }}
      />
    </Box>
  );
}
