/**
 * US-88.9 / FR-019: create (base 0) or supersede (base = latest version read)
 * one immutable programme draft version. No title, duration, credit minimum,
 * regulator or grading scale is defaulted; components are course keys in the
 * same school, authored first, so there is no programme/course cycle.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { offeredProgrammes, createProgrammeDraftVersion, type ProgrammeDraftVersionInput } from '@/lib/api/tertiary-staff';
import { ISO_DATE_PATTERN, KEY_PATTERN, parseKeyList, parseWhole } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

export interface AuthoredDraft {
  kind: 'programme' | 'course';
  key: string;
  version: number;
  dependsOn: string[];
}

interface Props {
  organizationId: string;
  online: boolean;
  onAuthored: (draft: AuthoredDraft) => void;
}

const EMPTY = { academic_program_id: '', programme_key: '', base_version: '0', components: '', rule_provenance: '', effective_from: '', effective_to: '' };

export function ProgrammeDraftForm({ organizationId, online, onAuthored }: Props) {
  const [v, setV] = useState(EMPTY);
  const [choices, setChoices] = useState<Awaited<ReturnType<typeof offeredProgrammes>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setChoices(undefined);
    setFailed(false);
    setV(EMPTY);
    if (online) void offeredProgrammes(organizationId).then(
      (items) => { if (active) setChoices(items); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, [organizationId, online, attempt]);
  const components = parseKeyList(v.components);
  // Provenance lines are kept as typed: a blank entry is a missing provenance
  // the server refuses, so it is not silently dropped here.
  const provenanceText = v.rule_provenance.replace(/\s+$/, '');
  const provenance = provenanceText ? provenanceText.split('\n').map((line) => line.trim()) : [];
  const base = parseWhole(v.base_version);
  const errors = {
    academic_program_id: !choices?.some((item) => item.id === v.academic_program_id),
    programme_key: !KEY_PATTERN.test(v.programme_key.trim()) || v.programme_key.trim().length > 64,
    base_version: base === undefined,
    components: components.length > 100 || components.some((c) => !KEY_PATTERN.test(c)),
    rule_provenance: provenance.length > 100,
    effective_from: !ISO_DATE_PATTERN.test(v.effective_from),
    effective_to:
      Boolean(v.effective_to) &&
      (!ISO_DATE_PATTERN.test(v.effective_to) || v.effective_to < v.effective_from),
  };
  const valid = !Object.values(errors).some(Boolean);
  const action = useStaffAction(createProgrammeDraftVersion, JSON.stringify(v));
  const set = (f: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [f]: e.target.value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || !online || base === undefined) return;
    const input: ProgrammeDraftVersionInput = {
      organization_id: organizationId,
      academic_program_id: v.academic_program_id,
      programme_key: v.programme_key.trim(),
      base_version: base,
      components,
      rule_provenance: provenance,
      effective_from: v.effective_from,
      ...(v.effective_to ? { effective_to: v.effective_to } : {}),
    };
    const result = await action.run(input);
    if (result) {
      onAuthored({ kind: 'programme', key: input.programme_key, version: result.version, dependsOn: components });
      setV((p) => ({ ...p, base_version: String(result.version) }));
    }
  };

  const dateProps = { type: 'date', slotProps: { inputLabel: { shrink: true } } };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Programme draft version">
      <Stack spacing={2}>
        {failed && <Alert severity="error" action={<Button onClick={() => retry(attempt + 1)}>Retry</Button>}>Could not load programmes.</Alert>}
        <TextField select id="academic-programme" label="Academic programme" value={v.academic_program_id}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          disabled={!choices?.length} onChange={set('academic_program_id')}>
          <option value="">{!online ? 'Offline' : !choices ? 'Loading programmes' : choices.length ? 'Select programme' : 'No published programme offered'}</option>
          {choices?.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
        </TextField>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField id="programme-key" label="Programme key" value={v.programme_key} onChange={set('programme_key')}
            error={Boolean(v.programme_key) && errors.programme_key} size="small" fullWidth />
          <TextField id="programme-base-version" label="Base version"
            helperText="0 for a new programme; otherwise the latest version you read."
            value={v.base_version} onChange={set('base_version')} error={errors.base_version} size="small" fullWidth
            slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
        </Stack>
        <TextField id="programme-components" label="Component course keys (comma or line separated)"
          value={v.components} onChange={set('components')} error={errors.components} multiline minRows={2} size="small" fullWidth />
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
