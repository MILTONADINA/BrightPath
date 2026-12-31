/**
 * Add one school-local slot to the in-memory draft working copy. Nothing is sent to
 * the server until the editor saves; the server validates authoritatively.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import {
  slotInputProblems,
  type TimetableDraftOption,
  type TimetableDraftOptions,
  type TimetableDraftSlotInput,
} from '@/hooks/useTimetableDraft';
import { ISO_WEEKDAYS } from './slot-format';
import { OfferingField } from './OfferingField';

export interface DraftSlotFormProps {
  options: TimetableDraftOptions;
  timezone: string;
  defaultDateFrom?: string | null;
  defaultDateTo?: string | null;
  disabled: boolean;
  onAdd: (slot: TimetableDraftSlotInput) => void;
}

interface FormState {
  class_section_id: string;
  subject_id: string;
  offering_version_id: string;
  room_id: string;
  local_day: number;
  local_start: string;
  local_end: string;
  local_date_from: string;
  local_date_to: string;
  staff: TimetableDraftOption[];
}

const initial = (from?: string | null, to?: string | null): FormState => ({
  class_section_id: '',
  subject_id: '',
  offering_version_id: '',
  room_id: '',
  local_day: 1,
  local_start: '',
  local_end: '',
  local_date_from: from?.slice(0, 10) ?? '',
  local_date_to: to?.slice(0, 10) ?? '',
  staff: [],
});

export function DraftSlotForm({ options, timezone, defaultDateFrom, defaultDateTo, disabled, onAdd }: DraftSlotFormProps) {
  const [form, setForm] = useState<FormState>(() => initial(defaultDateFrom, defaultDateTo));
  const [problems, setProblems] = useState<string[]>([]);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const slot: TimetableDraftSlotInput = {
      class_section_id: form.class_section_id,
      subject_id: form.subject_id,
      local_day: form.local_day,
      local_start: form.local_start,
      local_end: form.local_end,
      local_date_from: form.local_date_from,
      local_date_to: form.local_date_to,
      staff_ids: form.staff.map((t) => t.id),
      ...(form.offering_version_id ? { offering_version_id: form.offering_version_id } : {}),
      ...(form.room_id ? { room_id: form.room_id } : {}),
    };
    const found = slotInputProblems(slot);
    setProblems(found);
    if (found.length > 0) return;
    onAdd(slot);
    // Keep class, day and dates for quick entry of the next slot.
    setForm((f) => ({ ...f, subject_id: '', offering_version_id: '', room_id: '', local_start: '', local_end: '', staff: [] }));
  };

  return (
    <Box component="form" aria-label="Add a slot" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>Add a slot</Typography>
      <Typography variant="body2" color="text.secondary">
        {`Enter times as the school clock shows them (${timezone}).`}
      </Typography>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' } }}>
        <TextField select label="Class" value={form.class_section_id} disabled={disabled} required
          onChange={(e) =>
            setForm((f) => ({ ...f, class_section_id: e.target.value, offering_version_id: '' }))}>
          {options.classes.map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
        </TextField>
        <TextField select label="Subject" value={form.subject_id} disabled={disabled} required
          onChange={(e) => set('subject_id', e.target.value)}>
          {options.subjects.map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
        </TextField>
        <OfferingField
          classSectionId={form.class_section_id}
          value={form.offering_version_id}
          disabled={disabled}
          onChange={(value) => set('offering_version_id', value)}
        />
        <Autocomplete
          multiple
          options={options.teachers}
          value={form.staff}
          disabled={disabled}
          getOptionLabel={(o) => o.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_e, value) => set('staff', value.slice(0, 20))}
          renderInput={(params) => <TextField {...params} label="Teachers" />}
        />
        <TextField select label="Room (optional)" value={form.room_id} disabled={disabled || !options.roomsAvailable}
          helperText={options.roomsAvailable ? undefined : 'Room list unavailable to you; the slot will have no room.'}
          onChange={(e) => set('room_id', e.target.value)}>
          <MenuItem value="">No room</MenuItem>
          {options.rooms.map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
        </TextField>
        <TextField select label="Day" value={form.local_day} disabled={disabled} required
          onChange={(e) => set('local_day', Number(e.target.value))}>
          {ISO_WEEKDAYS.map((d) => <MenuItem key={d.value} value={d.value}>{d.label}</MenuItem>)}
        </TextField>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField type="time" label="Start" value={form.local_start} disabled={disabled} required fullWidth
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
            onChange={(e) => set('local_start', e.target.value)} />
          <TextField type="time" label="End" value={form.local_end} disabled={disabled} required fullWidth
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
            onChange={(e) => set('local_end', e.target.value)} />
        </Box>
        <TextField type="date" label="First date" value={form.local_date_from} disabled={disabled} required
          slotProps={{ inputLabel: { shrink: true } }}
          onChange={(e) => set('local_date_from', e.target.value)} />
        <TextField type="date" label="Last date" value={form.local_date_to} disabled={disabled} required
          slotProps={{ inputLabel: { shrink: true } }}
          onChange={(e) => set('local_date_to', e.target.value)} />
      </Box>
      {problems.length > 0 && (
        <Alert severity="error" role="alert">
          <Box component="ul" sx={{ m: 0, paddingInlineStart: 2 }}>
            {problems.map((p) => <li key={p}>{p}</li>)}
          </Box>
        </Alert>
      )}
      <Box>
        <Button type="submit" variant="outlined" startIcon={<AddIcon aria-hidden />} disabled={disabled} sx={{ minHeight: 40 }}>
          Add slot
        </Button>
      </Box>
    </Box>
  );
}

export default DraftSlotForm;
