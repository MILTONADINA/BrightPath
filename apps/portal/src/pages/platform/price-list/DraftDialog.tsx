import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { useStepUp } from '@/components/web-session/useStepUp';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { draftPayload, initialFields } from './draft-fields';
import {
  draftVersion, NotConfirmed, refusalMessage, REGIONS, STEP_UP_PURPOSE, type DraftBody, type Kind,
} from './price-list-api';

export function DraftDialog({ kind, from, onClose, onSaved }: {
  kind: Kind;
  from: Record<string, unknown> | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fields, setFields] = useState(() => initialFields(kind, from));
  const [effective, setEffective] = useState('');
  // One intent per distinct request: a retry reuses it, an edit renews it.
  const [intent, setIntent] = useState(newIntentId);
  const { requestStepUp } = useStepUp();
  const save = useMutation({
    mutationFn: async (body: DraftBody) => {
      if (!await requestStepUp(STEP_UP_PURPOSE)) throw new NotConfirmed();
      await draftVersion(body);
    },
    retry: false,
    onSuccess: onSaved,
  });
  const set = (name: string, value: string) => {
    setFields((old) => ({ ...old, [name]: value }));
    setIntent(newIntentId());
  };
  const input = (name: string, label: string, extra: object = {}) => (
    <TextField label={label} value={fields[name] ?? ''} required disabled={save.isPending}
      onChange={(event) => set(name, event.target.value)} {...extra} />
  );
  const whole = { inputProps: { inputMode: 'numeric', pattern: '[1-9][0-9]*' } };
  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    save.mutate({ kind, effective_at: new Date(effective).toISOString(), intent_id: intent, ...draftPayload(kind, fields) });
  }
  return <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth aria-labelledby="draft-title">
    <form onSubmit={submit}>
      <DialogTitle id="draft-title">New draft</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {save.isError && <Alert severity="error">{refusalMessage(save.error)}</Alert>}
          <TextField label="Takes effect" type="datetime-local" value={effective} required disabled={save.isPending}
            slotProps={{ inputLabel: { shrink: true } }}
            helperText="Must still be in the future when the second operator approves."
            onChange={(event) => { setEffective(event.target.value); setIntent(newIntentId()); }} />
          {kind === 'trial_terms' && <>
            {input('length_days', 'Trial length in days', { type: 'number', inputProps: { min: 1, max: 9999 } })}
            {input('sms_allowance', 'SMS allowance', { type: 'number', inputProps: { min: 0 } })}
          </>}
          {kind === 'region_map' && input('countries', 'Country regions', {
            multiline: true, minRows: 6, helperText: 'One per line, such as KE=KENYA. Regions: KENYA, AFRICA, WORLD.',
          })}
          {kind === 'price_list' && REGIONS.map((region) => <Stack key={region} spacing={2}>
            {input(`${region}.currency`, `${region} currency`, { select: true, children: ['KES', 'USD'].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>) })}
            {input(`${region}.period`, `${region} billing period`, { select: true, children: ['term', 'month'].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>) })}
            {input(`${region}.unit_minor`, `${region} price per student (minor units)`, whole)}
            {input(`${region}.minimum_minor`, `${region} minimum per period (minor units)`, whole)}
          </Stack>)}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button sx={{ minHeight: 48 }} type="submit" variant="contained" disabled={save.isPending}>Save draft</Button>
      </DialogActions>
    </form>
  </Dialog>;
}
