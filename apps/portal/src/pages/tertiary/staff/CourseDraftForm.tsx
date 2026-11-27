/**
 * US-88.9 / FR-020: create (base 0) or supersede one immutable course draft
 * version with exact load units and same-school rule references. Cycles,
 * unknown or cross-school references and stale bases are refused by the
 * server; prerequisites and co-requisites are entered separately so a
 * permitted co-requisite is never mistaken for a cycle. No grade scale or
 * load value is defaulted.
 */
import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { createCourseDraftVersion, type CourseDraftVersionInput } from '@/lib/api/tertiary-staff';
import { KEY_PATTERN, parseKeyList, parseWhole } from './staff-intent';
import type { AuthoredDraft } from './ProgrammeDraftForm';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

interface Props {
  organizationId: string;
  online: boolean;
  onAuthored: (draft: AuthoredDraft) => void;
}

const EMPTY = { course_key: '', base_version: '0', prerequisites: '', corequisites: '', equivalencies: '', load_units: '' };
const LISTS = [
  ['prerequisites', 'Prerequisite course keys'],
  ['corequisites', 'Co-requisite course keys'],
  ['equivalencies', 'Equivalent course keys'],
] as const;

/** Parses "kind=value" lines; returns null when any line is malformed. */
export function parseLoadUnits(raw: string): Record<string, number> | null {
  const units: Record<string, number> = {};
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  for (const line of lines) {
    const match = /^([A-Za-z0-9_.-]{1,64})\s*=\s*(\d+)$/.exec(line);
    if (!match || match[1] in units) return null;
    units[match[1]] = Number(match[2]);
  }
  return units;
}

export function CourseDraftForm({ organizationId, online, onAuthored }: Props) {
  const [v, setV] = useState(EMPTY);
  const base = parseWhole(v.base_version);
  const lists = Object.fromEntries(LISTS.map(([f]) => [f, parseKeyList(v[f])])) as Record<(typeof LISTS)[number][0], string[]>;
  const loadUnits = parseLoadUnits(v.load_units);
  const listInvalid = (keys: string[]) => keys.length > 50 || keys.some((k) => !KEY_PATTERN.test(k) || k.length > 64);
  const errors = {
    course_key: !KEY_PATTERN.test(v.course_key.trim()) || v.course_key.trim().length > 64,
    base_version: base === undefined,
    prerequisites: listInvalid(lists.prerequisites),
    corequisites: listInvalid(lists.corequisites),
    equivalencies: listInvalid(lists.equivalencies),
    load_units: loadUnits === null,
  };
  const valid = !Object.values(errors).some(Boolean);
  const action = useStaffAction(createCourseDraftVersion, JSON.stringify(v));
  const set = (f: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [f]: e.target.value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || !online || base === undefined || !loadUnits) return;
    const input: CourseDraftVersionInput = {
      organization_id: organizationId,
      course_key: v.course_key.trim(),
      base_version: base,
      prerequisites: lists.prerequisites,
      corequisites: lists.corequisites,
      equivalencies: lists.equivalencies,
      load_units: loadUnits,
    };
    const result = await action.run(input);
    if (result) {
      const dependsOn = [...new Set([...lists.prerequisites, ...lists.corequisites])];
      onAuthored({ kind: 'course', key: input.course_key, version: result.version, dependsOn });
      setV((p) => ({ ...p, base_version: String(result.version) }));
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Course draft version">
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField id="course-key" label="Course key" value={v.course_key} onChange={set('course_key')}
            error={Boolean(v.course_key) && errors.course_key} size="small" fullWidth />
          <TextField id="course-base-version" label="Base version"
            helperText="0 for a new course; otherwise the latest version you read."
            value={v.base_version} onChange={set('base_version')} error={errors.base_version} size="small" fullWidth
            slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {LISTS.map(([f, label]) => (
            <TextField key={f} id={`course-${f}`} label={label} value={v[f]} onChange={set(f)} error={errors[f]}
              helperText="Same-school keys, comma or line separated" multiline minRows={2} size="small" fullWidth />
          ))}
        </Stack>
        <TextField id="course-load-units" label="Load units (one kind=value per line)"
          helperText="Exact whole numbers for kinds named by the school load policy, for example credits=3. Nothing is defaulted."
          value={v.load_units} onChange={set('load_units')} error={Boolean(v.load_units) && errors.load_units}
          multiline minRows={2} size="small" fullWidth />
        <StaffErrorAlert error={action.error} />
        <LiveResult>
          {action.result ? (
            <Alert severity="success" data-testid="course-draft-result">
              {action.result.status === 'replayed' ? 'Already saved (same request).' : 'Course draft saved.'} Version{' '}
              {action.result.version}. Added to the manifest as not yet reviewed.
            </Alert>
          ) : null}
        </LiveResult>
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || !online || action.pending} sx={{ minHeight: 44 }}>
            {action.pending ? 'Saving…' : base && base > 0 ? 'Save superseding version' : 'Create draft version'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
