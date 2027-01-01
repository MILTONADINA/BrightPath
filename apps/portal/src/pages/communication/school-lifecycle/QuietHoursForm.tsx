import { useState, type FormEvent } from 'react';
import { Button, MenuItem, Stack, TextField } from '@mui/material';
import {
  QUIET_HOURS_CHANNELS,
  type QuietHoursChannel,
  type QuietHoursValues,
} from '@/lib/api/communication/school-quiet-hours';

const toMinute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

interface Props {
  busy: boolean;
  onChange: () => void;
  onSave: (values: QuietHoursValues & { reason: string }) => void;
}

export function QuietHoursForm({ busy, onChange, onSave }: Props) {
  const [form, setForm] = useState({
    channel: 'sms' as QuietHoursChannel,
    window_kind: 'daily' as 'none' | 'daily',
    start: '21:00',
    end: '07:00',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    from: '',
    reason: '',
  });
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => {
    onChange();
    setForm((previous) => ({ ...previous, [key]: event.target.value }));
  };
  const daily = form.window_kind === 'daily';
  const complete = Boolean(
    form.from && form.timezone.trim() && form.reason.trim() && (!daily || (form.start && form.end))
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    onSave({
      channel: form.channel,
      window_kind: form.window_kind,
      ...(daily ? { start_minute: toMinute(form.start), end_minute: toMinute(form.end) } : {}),
      timezone: form.timezone.trim(),
      effective_from: new Date(form.from).toISOString(),
      reason: form.reason.trim(),
    });
  }

  return (
    <Stack component="form" spacing={2} onSubmit={submit} aria-label="Draft quiet hours">
      <TextField select label="Channel" value={form.channel} onChange={set('channel')}>
        {QUIET_HOURS_CHANNELS.map((channel) => (
          <MenuItem key={channel} value={channel}>
            {channel}
          </MenuItem>
        ))}
      </TextField>
      <TextField select label="Window" value={form.window_kind} onChange={set('window_kind')}>
        <MenuItem value="daily">Every day between two times</MenuItem>
        <MenuItem value="none">No quiet hours</MenuItem>
      </TextField>
      {daily && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            type="time"
            label="Starts"
            value={form.start}
            onChange={set('start')}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="time"
            label="Ends"
            value={form.end}
            onChange={set('end')}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
      )}
      <TextField required label="Time zone" value={form.timezone} onChange={set('timezone')} />
      <TextField
        required
        type="datetime-local"
        label="In effect from"
        value={form.from}
        onChange={set('from')}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        required
        multiline
        label="Reason"
        value={form.reason}
        onChange={set('reason')}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={busy || !complete}>
        Save draft
      </Button>
    </Stack>
  );
}
