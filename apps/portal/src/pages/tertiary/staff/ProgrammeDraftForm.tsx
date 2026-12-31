/**
 * US-88.9 / FR-019: create or supersede (from the latest version read)
 * one immutable programme draft version. No title, duration, credit minimum,
 * regulator or grading scale is defaulted; components are courses of the
 * same school, authored first, so there is no programme/course cycle.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { createProgrammeDraftVersion, type ProgrammeDraftVersionInput } from '@/lib/api/tertiary-staff';
import { ChoicePicker, ChoicesPicker } from './ChoicePicker';
import { DraftKeyField } from './DraftKeyField';
import { NO_DRAFT_KEY, resolveDraftKey } from './draft-key';
import { ISO_DATE_PATTERN } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';
import { useStaffChoices } from './useStaffChoices';

interface Props {
  organizationId: string;
  online: boolean;
  onAuthored: () => void;
}

const EMPTY = { academic_program_id: '', rule_provenance: '', effective_from: '', effective_to: '' };

export function ProgrammeDraftForm({ organizationId, online, onAuthored }: Props) {
  const [v, setV] = useState(EMPTY);
  const [name, setName] = useState(NO_DRAFT_KEY);
  const [components, setComponents] = useState<string[]>([]);
  const records = useStaffChoices('drafts', organizationId, { kind: 'academic_programme' }, online);
  const programmes = useStaffChoices('drafts', organizationId, { kind: 'programme' }, online);
  const courses = useStaffChoices('drafts', organizationId, { kind: 'course' }, online);
  const { key, base, valid: keyValid } = resolveDraftKey(name, programmes);
  // Provenance lines are kept as typed: a blank entry is a missing provenance
  // the server refuses, so it is not silently dropped here.
  const provenanceText = v.rule_provenance.replace(/\s+$/, '');
  const provenance = provenanceText ? provenanceText.split('\n').map((line) => line.trim()) : [];
  const errors = {
    academic_program_id: !records.items.some((item) => item.id === v.academic_program_id),
    programme_key: !keyValid,
    components: components.length > 100,
    rule_provenance: provenance.length > 100,
    effective_from: !ISO_DATE_PATTERN.test(v.effective_from),
    effective_to:
      Boolean(v.effective_to) &&
      (!ISO_DATE_PATTERN.test(v.effective_to) || v.effective_to < v.effective_from),
  };
  const valid = !Object.values(errors).some(Boolean);
  const action = useStaffAction(createProgrammeDraftVersion, JSON.stringify([v, key, base, components]));
  const set = (f: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [f]: e.target.value }));

  const { retry } = programmes;
  const conflict = action.error?.kind === 'conflict';
  useEffect(() => {
    if (conflict) retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per refusal
  }, [conflict]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || !online) return;
    const input: ProgrammeDraftVersionInput = {
      organization_id: organizationId,
      academic_program_id: v.academic_program_id,
      programme_key: key,
      base_version: base,
      components,
      rule_provenance: provenance,
      effective_from: v.effective_from,
      ...(v.effective_to ? { effective_to: v.effective_to } : {}),
    };
    const result = await action.run(input);
    if (result) {
      setV(EMPTY);
      setName(NO_DRAFT_KEY);
      setComponents([]);
      onAuthored();
    }
  };

  const dateProps = { type: 'date', slotProps: { inputLabel: { shrink: true } } };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Programme draft version">
      <Stack spacing={2}>
        <ChoicePicker id="academic-programme" label="Academic programme" choices={records} value={v.academic_program_id}
          empty="The school has no published programme on offer." onChange={(c) => setV((p) => ({ ...p, academic_program_id: c?.id ?? '' }))} />
        <DraftKeyField noun="programme" value={name} choices={programmes} onChange={setName} />
        <ChoicesPicker id="programme-components" label="Component courses" choices={courses} value={components}
          empty="No course yet. Save the courses first." error={errors.components} onChange={setComponents} />
        <TextField id="programme-rule-provenance" label="Rule provenance (one reference per line)"
          helperText="Each rule needs a provenance reference; a blank line is refused as missing provenance."
          value={v.rule_provenance} onChange={set('rule_provenance')} error={errors.rule_provenance} multiline minRows={2} size="small" fullWidth />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField id="programme-effective-from" label="Effective from" value={v.effective_from} onChange={set('effective_from')}
            error={Boolean(v.effective_from) && errors.effective_from} size="small" fullWidth {...dateProps} />
          <TextField id="programme-effective-to" label="Effective to (optional)" value={v.effective_to} onChange={set('effective_to')}
            error={errors.effective_to} helperText={errors.effective_to ? 'Must not be before the start.' : undefined}
            size="small" fullWidth {...dateProps} />
        </Stack>
        <StaffErrorAlert error={action.error} />
        <LiveResult>
          {action.result ? (
            <Alert severity="success" data-testid="programme-draft-result">
              {action.result.status === 'replayed' ? 'Already saved (same request).' : 'Programme draft saved.'} Version{' '}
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
