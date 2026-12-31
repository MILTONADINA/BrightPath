/**
 * US-88.8 / FR-016: publish one offering against the current catalogue,
 * programme and period versions with physical, instructional, safety and
 * approved override capacity. Every item is picked from what the server
 * accepts now, and its version travels with it, so a change in between is
 * refused as stale. The safety-cap warning mirrors the backend rule.
 */
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { publishOffering, type PublishOfferingInput } from '@/lib/api/tertiary-staff';
import { ChoicePicker, ChoicesPicker } from './ChoicePicker';
import { assessCapacity } from './offering-capacity';
import { parseWhole } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';
import { useStaffChoices } from './useStaffChoices';

interface Picks {
  offering: string;
  programme: string;
  period: string;
  provider: string;
  lecturers: string[];
}
interface Versions {
  catalogue: number;
  programme: number;
  period: number;
}
const NO_PICKS: Picks = { offering: '', programme: '', period: '', provider: '', lecturers: [] };
const EMPTY = {
  category: '',
  physical: '',
  instructional: '',
  safety: '',
  approved_override: '',
  slot_starts_at: '',
  slot_ends_at: '',
};
type Field = keyof typeof EMPTY;

const LABELS: Record<Field, string> = {
  category: 'Browse category',
  physical: 'Physical capacity',
  instructional: 'Instructional capacity',
  safety: 'Safety capacity',
  approved_override: 'Approved override seats (optional)',
  slot_starts_at: 'Meeting slot start (optional)',
  slot_ends_at: 'Meeting slot end (optional)',
};

function validate(v: typeof EMPTY): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (!v.category.trim() || v.category.trim().length > 64) e.category = 'Required, up to 64 characters.';
  for (const f of ['physical', 'instructional', 'safety'] as const) {
    const n = parseWhole(v[f]);
    if (n === undefined || n > 100000) e[f] = 'Whole number from 0 to 100000.';
  }
  if (v.approved_override.trim()) {
    const n = parseWhole(v.approved_override);
    if (n === undefined || n > 100000) e.approved_override = 'Whole number from 0 to 100000, or leave blank.';
  }
  const hasStart = Boolean(v.slot_starts_at);
  const hasEnd = Boolean(v.slot_ends_at);
  if (hasStart !== hasEnd) e.slot_ends_at = 'Give both slot bounds or neither.';
  else if (hasStart && new Date(v.slot_ends_at) <= new Date(v.slot_starts_at)) e.slot_ends_at = 'The end must be after the start.';
  return e;
}

function toInput(v: typeof EMPTY, picks: Picks, versions: Versions, organizationId: string): PublishOfferingInput {
  const override = v.approved_override.trim() ? parseWhole(v.approved_override) : undefined;
  return {
    organization_id: organizationId,
    offering_id: picks.offering,
    catalogue_publication_version: versions.catalogue,
    programme_key: picks.programme,
    programme_version: versions.programme,
    period_key: picks.period,
    period_version: versions.period,
    delivery_provider: picks.provider,
    category: v.category.trim(),
    capacity: {
      physical: Number(v.physical),
      instructional: Number(v.instructional),
      safety: Number(v.safety),
      ...(override !== undefined ? { approved_override: override } : {}),
    },
    lecturer_ids: picks.lecturers,
    ...(v.slot_starts_at && v.slot_ends_at
      ? {
          slot_starts_at: new Date(v.slot_starts_at).toISOString(),
          slot_ends_at: new Date(v.slot_ends_at).toISOString(),
        }
      : {}),
  };
}

interface Props {
  organizationId: string;
  online: boolean;
  onPublished: () => void;
}

export function OfferingPublishForm({ organizationId, online, onPublished }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [picks, setPicks] = useState(NO_PICKS);
  const offerings = useStaffChoices('offerings', organizationId, { kind: 'offering' }, online);
  const programmes = useStaffChoices('offerings', organizationId, { kind: 'programme' }, online);
  const periods = useStaffChoices('offerings', organizationId, { kind: 'period' }, online);
  const providers = useStaffChoices('offerings', organizationId, { kind: 'provider' }, online);
  const lecturers = useStaffChoices(
    'offerings', organizationId, { kind: 'lecturer', programme_key: picks.programme }, online && Boolean(picks.programme),
  );
  const programme = programmes.items.find((c) => c.id === picks.programme);
  const period = periods.items.find((c) => c.id === picks.period);
  const versions: Versions = {
    catalogue: programme?.catalogue_version ?? 0, programme: programme?.version ?? 0, period: period?.version ?? 0,
  };
  const picked = Boolean(picks.offering && picks.provider && versions.catalogue && versions.programme && versions.period)
    && picks.lecturers.length <= 20;
  const [touched, setTouched] = useState(false);
  const errors = useMemo(() => validate(values), [values]);
  const digest = JSON.stringify([values, picks, versions]);
  const action = useStaffAction(publishOffering, digest);
  const capacity = assessCapacity({
    physical: parseWhole(values.physical),
    instructional: parseWhole(values.instructional),
    safety: parseWhole(values.safety),
    override: values.approved_override.trim() ? parseWhole(values.approved_override) : undefined,
  });
  const invalid = !picked || Object.keys(errors).length > 0 || capacity.state === 'override_exceeds_safety';

  const set = (f: Field) => (ev: ChangeEvent<HTMLInputElement>) =>
    setValues((prev) => ({ ...prev, [f]: ev.target.value }));

  const conflict = action.error?.kind === 'conflict';
  useEffect(() => {
    // A stale version or a taken offering: read the lists again before the next try.
    if (conflict) [offerings, programmes, periods].forEach((list) => list.retry());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per refusal
  }, [conflict]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setTouched(true);
    if (invalid || !online) return;
    const result = await action.run(toInput(values, picks, versions, organizationId));
    if (result) {
      setValues(EMPTY);
      setPicks(NO_PICKS);
      setTouched(false);
      onPublished();
    }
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
        <ChoicePicker id="offering-offering" label="Offering" choices={offerings} value={picks.offering}
          error={touched && !picks.offering} empty="No unpublished offering in this school."
          onChange={(c) => setPicks((p) => ({ ...p, offering: c?.id ?? '' }))} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <ChoicePicker id="offering-programme" label="Programme" choices={programmes} value={picks.programme}
            error={touched && !picks.programme} empty="No programme in the published catalogue yet."
            onChange={(c) => setPicks((p) => ({ ...p, programme: c?.id ?? '', lecturers: [] }))} />
          <ChoicePicker id="offering-period" label="Academic period" choices={periods} value={picks.period}
            error={touched && !picks.period} empty="No current or coming academic period."
            onChange={(c) => setPicks((p) => ({ ...p, period: c?.id ?? '' }))} />
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <ChoicePicker id="offering-provider" label="Delivery provider" choices={providers} value={picks.provider}
            error={touched && !picks.provider} empty="No delivery provider is admitted. Record one under Qualification Records."
            onChange={(c) => setPicks((p) => ({ ...p, provider: c?.id ?? '' }))} />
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
        <ChoicesPicker id="offering-lecturers" label="Lecturers (optional)" choices={lecturers} value={picks.lecturers}
          error={picks.lecturers.length > 20}
          empty={picks.programme ? 'No lecturer has an accepted qualification for this programme.' : 'Pick the programme first.'}
          helperText="At most 20. Only lecturers with an accepted qualification are listed."
          onChange={(ids) => setPicks((p) => ({ ...p, lecturers: ids }))} />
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
