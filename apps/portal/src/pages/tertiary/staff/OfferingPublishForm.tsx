/**
 * US-88.8 / FR-016: publish one offering from exact catalogue, programme and
 * period versions with physical, instructional, safety and approved override
 * capacity. The safety-cap warning mirrors the backend rule; the server
 * decides and returns a typed refusal for the one failing transition.
 */
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { publishOffering, type PublishOfferingInput } from '@/lib/api/tertiary-staff';
import { assessCapacity } from './offering-capacity';
import { KEY_PATTERN, UUID_PATTERN, parseKeyList, parseWhole } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

const EMPTY = {
  offering_id: '',
  catalogue_publication_version: '',
  programme_key: '',
  programme_version: '',
  period_key: '',
  period_version: '',
  delivery_provider: '',
  category: '',
  physical: '',
  instructional: '',
  safety: '',
  approved_override: '',
  lecturer_ids: '',
  slot_starts_at: '',
  slot_ends_at: '',
};
type Field = keyof typeof EMPTY;

const LABELS: Record<Field, string> = {
  offering_id: 'Offering id',
  catalogue_publication_version: 'Catalogue publication version',
  programme_key: 'Programme key',
  programme_version: 'Programme version',
  period_key: 'Academic period key',
  period_version: 'Academic period version',
  delivery_provider: 'Delivery provider code',
  category: 'Browse category',
  physical: 'Physical capacity',
  instructional: 'Instructional capacity',
  safety: 'Safety capacity',
  approved_override: 'Approved override seats (optional)',
  lecturer_ids: 'Lecturer staff ids (optional, comma separated)',
  slot_starts_at: 'Meeting slot start (optional)',
  slot_ends_at: 'Meeting slot end (optional)',
};

function validate(v: typeof EMPTY): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (!UUID_PATTERN.test(v.offering_id.trim())) e.offering_id = 'Enter the offering id (UUID).';
  for (const f of ['catalogue_publication_version', 'programme_version', 'period_version'] as const) {
    const n = parseWhole(v[f]);
    if (n === undefined || n < 1) e[f] = 'Enter the exact version you read (1 or more).';
  }
  for (const f of ['programme_key', 'period_key'] as const) {
    if (!KEY_PATTERN.test(v[f].trim()) || v[f].trim().length > 64) e[f] = 'Letters, digits, dot, dash or underscore.';
  }
  for (const f of ['delivery_provider', 'category'] as const) {
    if (!v[f].trim() || v[f].trim().length > 64) e[f] = 'Required, up to 64 characters.';
  }
  for (const f of ['physical', 'instructional', 'safety'] as const) {
    const n = parseWhole(v[f]);
    if (n === undefined || n > 100000) e[f] = 'Whole number from 0 to 100000.';
  }
  if (v.approved_override.trim()) {
    const n = parseWhole(v.approved_override);
    if (n === undefined || n > 100000) e.approved_override = 'Whole number from 0 to 100000, or leave blank.';
  }
  const ids = parseKeyList(v.lecturer_ids);
  if (ids.length > 20) e.lecturer_ids = 'At most 20 lecturers.';
  else if (ids.some((id) => !UUID_PATTERN.test(id))) e.lecturer_ids = 'Each lecturer id must be a UUID.';
  const hasStart = Boolean(v.slot_starts_at);
  const hasEnd = Boolean(v.slot_ends_at);
  if (hasStart !== hasEnd) e.slot_ends_at = 'Give both slot bounds or neither.';
  else if (hasStart && new Date(v.slot_ends_at) <= new Date(v.slot_starts_at)) e.slot_ends_at = 'The end must be after the start.';
  return e;
}

function toInput(v: typeof EMPTY, organizationId: string): PublishOfferingInput {
  const override = v.approved_override.trim() ? parseWhole(v.approved_override) : undefined;
  return {
    organization_id: organizationId,
    offering_id: v.offering_id.trim(),
    catalogue_publication_version: Number(v.catalogue_publication_version),
    programme_key: v.programme_key.trim(),
    programme_version: Number(v.programme_version),
    period_key: v.period_key.trim(),
    period_version: Number(v.period_version),
    delivery_provider: v.delivery_provider.trim(),
    category: v.category.trim(),
    capacity: {
      physical: Number(v.physical),
      instructional: Number(v.instructional),
      safety: Number(v.safety),
      ...(override !== undefined ? { approved_override: override } : {}),
    },
    lecturer_ids: parseKeyList(v.lecturer_ids),
    ...(v.slot_starts_at && v.slot_ends_at
      ? {
          slot_starts_at: new Date(v.slot_starts_at).toISOString(),
          slot_ends_at: new Date(v.slot_ends_at).toISOString(),
        }
      : {}),
  };
}

export function OfferingPublishForm({ organizationId, online }: { organizationId: string; online: boolean }) {
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState(false);
  const errors = useMemo(() => validate(values), [values]);
  const digest = JSON.stringify(values);
  const action = useStaffAction(publishOffering, digest);
  const capacity = assessCapacity({
    physical: parseWhole(values.physical),
    instructional: parseWhole(values.instructional),
    safety: parseWhole(values.safety),
    override: values.approved_override.trim() ? parseWhole(values.approved_override) : undefined,
  });
  const invalid = Object.keys(errors).length > 0 || capacity.state === 'override_exceeds_safety';

  const set = (f: Field) => (ev: ChangeEvent<HTMLInputElement>) =>
    setValues((prev) => ({ ...prev, [f]: ev.target.value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setTouched(true);
    if (invalid || !online) return;
    await action.run(toInput(values, organizationId));
  };

  const field = (f: Field, extra: Record<string, unknown> = {}) => (
    <TextField
      key={f}
      id={`offering-${f}`}
      label={LABELS[f]}
      value={values[f]}
      onChange={set(f)}
      error={touched && Boolean(errors[f])}
      helperText={touched ? errors[f] : undefined}
      fullWidth
      size="small"
      {...extra}
    />
  );
  const numeric = { inputMode: 'numeric' as const };
  const dateTime = { type: 'datetime-local', slotProps: { inputLabel: { shrink: true } } };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Publish offering">
      <Stack spacing={2}>
        {field('offering_id')}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {field('catalogue_publication_version', { slotProps: { htmlInput: numeric } })}
          {field('programme_key')}
          {field('programme_version', { slotProps: { htmlInput: numeric } })}
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {field('period_key')}
          {field('period_version', { slotProps: { htmlInput: numeric } })}
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {field('delivery_provider')}
          {field('category')}
        </Stack>
        <Typography variant="subtitle2" component="h3">Capacity</Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {(['physical', 'instructional', 'safety', 'approved_override'] as const).map((f) =>
            field(f, { slotProps: { htmlInput: numeric } }),
          )}
        </Stack>
        {capacity.state === 'override_exceeds_safety' ? (
          <Alert severity="error" data-testid="safety-cap-warning">
            Instructional capacity plus the override ({capacity.requested}) is above the physical or safety
            cap ({capacity.cap}). An override can never exceed physical or safety capacity.
          </Alert>
        ) : null}
        {capacity.state === 'ok' ? (
          <Alert severity={capacity.instructionalAboveCap ? 'warning' : 'info'} data-testid="capacity-summary">
            Effective capacity: {capacity.effective} seats.
            {capacity.instructionalAboveCap ? ' Instructional capacity is above the physical or safety cap and is limited by it.' : ''}
          </Alert>
        ) : null}
        {field('lecturer_ids', { multiline: true, minRows: 2 })}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {field('slot_starts_at', dateTime)}
          {field('slot_ends_at', dateTime)}
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Without a slot the timetable is unknown; it is never assumed free.
        </Typography>
        <StaffErrorAlert error={action.error} />
        <LiveResult>
          {action.result ? (
            <Alert severity="success" data-testid="publish-result">
              {action.result.status === 'replayed' ? 'Already published (same request).' : 'Offering published.'}{' '}
              Effective capacity {action.result.effective_capacity}; lecturers {action.result.lecturer_count}.
            </Alert>
          ) : null}
        </LiveResult>
        <Box>
          <Button
            type="submit"
            variant="contained"
            disabled={action.pending || !online || (touched && invalid)}
            sx={{ minHeight: 44 }}
          >
            {action.pending ? 'Publishing…' : 'Publish offering'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
