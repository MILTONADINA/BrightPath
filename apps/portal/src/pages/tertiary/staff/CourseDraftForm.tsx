/**
 * US-88.9 / FR-020: create or supersede one immutable course draft version
 * with exact load units and same-school rule references. Cycles, unknown or
 * cross-school references and stale bases are refused by the server;
 * prerequisites and co-requisites are picked separately so a permitted
 * co-requisite is never mistaken for a cycle. No load value is defaulted.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { createCourseDraftVersion, type CourseDraftVersionInput } from '@/lib/api/tertiary-staff';
import { ChoicesPicker } from './ChoicePicker';
import { DraftKeyField } from './DraftKeyField';
import { NO_DRAFT_KEY, resolveDraftKey } from './draft-key';
import { readLoadUnits } from './CourseDraftForm.helpers';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';
import { useStaffChoices } from './useStaffChoices';

interface Props {
  organizationId: string;
  online: boolean;
  onAuthored: () => void;
}

const LISTS = [
  ['prerequisites', 'Prerequisite courses'],
  ['corequisites', 'Co-requisite courses'],
  ['equivalencies', 'Equivalent courses'],
] as const;
const NO_LISTS = { prerequisites: [] as string[], corequisites: [] as string[], equivalencies: [] as string[] };

export function CourseDraftForm({ organizationId, online, onAuthored }: Props) {
  const [name, setName] = useState(NO_DRAFT_KEY);
  const [lists, setLists] = useState(NO_LISTS);
  const [loads, setLoads] = useState<Record<string, string>>({});
  const courses = useStaffChoices('drafts', organizationId, { kind: 'course' }, online);
  const kinds = useStaffChoices('drafts', organizationId, { kind: 'load_kind' }, online);
  const { key, base, valid: keyValid } = resolveDraftKey(name, courses);
  const others = { ...courses, items: courses.items.filter((c) => c.id !== key) };
  const loadUnits = readLoadUnits(loads);
  const valid = keyValid && loadUnits !== null && Object.values(lists).every((keys) => keys.length <= 50 && !keys.includes(key));
  const action = useStaffAction(createCourseDraftVersion, JSON.stringify([key, base, lists, loads]));

  const { retry } = courses;
  const conflict = action.error?.kind === 'conflict';
  useEffect(() => {
    if (conflict) retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per refusal
  }, [conflict]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || !online || !loadUnits) return;
    const input: CourseDraftVersionInput = {
      organization_id: organizationId, course_key: key, base_version: base, ...lists, load_units: loadUnits,
    };
    const result = await action.run(input);
    if (result) {
      setName(NO_DRAFT_KEY);
      setLists(NO_LISTS);
      setLoads({});
      onAuthored();
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Course draft version">
      <Stack spacing={2}>
        <DraftKeyField noun="course" value={name} choices={courses} onChange={setName} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {LISTS.map(([f, label]) => (
            <ChoicesPicker key={f} id={`course-${f}`} label={label} choices={others} value={lists[f]}
              empty="No other course yet." onChange={(ids) => setLists((p) => ({ ...p, [f]: ids }))} />
          ))}
        </Stack>
        {kinds.state === 'failed' ? (
          <Alert severity="error" action={<Button onClick={kinds.retry}>Retry</Button>}>Could not load the load units.</Alert>
        ) : null}
        {kinds.state === 'ready' && online && kinds.items.length === 0 ? (
          <Alert severity="info" data-testid="load-kinds-empty">
            The school has no registration policy in force, so no load unit can be recorded yet. Publish the policy first.
          </Alert>
        ) : null}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {kinds.items.map((kind) => (
            <TextField key={kind.id} id={`course-load-${kind.id}`} label={`Load: ${kind.label}`} size="small" fullWidth
              value={loads[kind.id] ?? ''} onChange={(e) => setLoads((p) => ({ ...p, [kind.id]: e.target.value }))}
              error={Boolean(loads[kind.id]?.trim()) && !/^\d+$/.test(loads[kind.id].trim())}
              helperText="Whole number, or leave empty." slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
          ))}
        </Stack>
        <StaffErrorAlert error={action.error} />
        <LiveResult>
          {action.result ? (
            <Alert severity="success" data-testid="course-draft-result">
              {action.result.status === 'replayed' ? 'Already saved (same request).' : 'Course draft saved.'} Version{' '}
              {action.result.version}. Another person can now review and publish it.
            </Alert>
          ) : null}
        </LiveResult>
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || !online || action.pending} sx={{ minHeight: 44 }}>
            {action.pending ? 'Saving…' : base > 0 ? 'Save superseding version' : 'Create draft version'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
