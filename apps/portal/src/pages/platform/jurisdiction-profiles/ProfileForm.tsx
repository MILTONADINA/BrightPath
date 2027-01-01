import { useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { writeOutcomeUnknown } from '@/pages/settings/locale-policy/degradedRules';
import { localePolicyErrorKind } from '@/lib/api/locale-policy';
import { NOT_AVAILABLE_YET, variantError } from '@/pages/settings/locale-policy/schemaVariantsApi';
import { useContentIntent } from '@/pages/settings/locale-policy/useContentIntent';
import { sendProfile, type ProfileContent, type ProfileDraft, type ProfilePublication } from './jurisdictionApi';

export type Editor =
  | { kind: 'draft'; base?: ProfilePublication }
  | { kind: 'publish'; draft: ProfileDraft };

const EMPTY = {
  country_code: '', matrix_version: '', rights_deadline_policy_ref: '', retention_policy_ref: '',
  supplied_by: '', effective: '', reason: '', decision: '',
};
type Field = keyof typeof EMPTY;

interface Props {
  tenantId: string;
  editor: Editor;
  close: () => void;
  saved: (message: string) => void;
}

/** One draft or one publication for the picked tenant. Nothing here is the text of a law. */
export default function ProfileForm({ tenantId, editor, close, saved }: Props) {
  const online = useOnlineStatus();
  const intentFor = useContentIntent();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const markSaved = useUnsavedDraft(form, saving || unconfirmed);
  const publish = editor.kind === 'publish' ? editor.draft : undefined;
  const base = editor.kind === 'draft' ? editor.base : undefined;

  function action() {
    const decision = form.decision.trim();
    if (publish) {
      return decision
        ? { publish: publish.id, tenantId, decision, intent: intentFor([tenantId, publish.id, decision]) }
        : undefined;
    }
    const date = new Date(form.effective);
    const content: ProfileContent = {
      tenant_id: tenantId,
      country_code: form.country_code.trim().toUpperCase(),
      matrix_version: form.matrix_version.trim(),
      rights_deadline_policy_ref: form.rights_deadline_policy_ref.trim(),
      retention_policy_ref: form.retention_policy_ref.trim(),
      supplied_by: form.supplied_by.trim(),
      effective_from: Number.isFinite(date.getTime()) ? date.toISOString() : '',
      reason: form.reason.trim(),
      ...(base && { supersedes_profile_id: base.profile_id }),
    };
    if (!Object.values(content).every(Boolean) || !/^[A-Z]{2}$/.test(content.country_code)) return;
    return { draft: content, intent: intentFor(content) };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || busy.current) return;
    const request = action();
    if (!request) {
      setError('Complete every field. The country code is two letters.');
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await sendProfile(request);
      markSaved(form);
      saved(publish ? 'Profile published.' : 'Draft saved. A different operator must publish it.');
    } catch (cause) {
      const unknown = writeOutcomeUnknown(cause);
      setUnconfirmed(unknown);
      setError(unknown
        ? 'We could not confirm the result. Send the same details again to check whether they were saved.'
        : localePolicyErrorKind(cause) === 'disabled'
          ? NOT_AVAILABLE_YET
          : variantError(cause, 'The request was refused. Check the details and the drafts list.'));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function field(key: Field, label: string, maxLength: number, type?: string) {
    return <TextField required label={label} type={type} value={form[key]} disabled={saving}
      slotProps={{ htmlInput: { maxLength }, ...(type && { inputLabel: { shrink: true } }) }}
      onChange={event => setForm({ ...form, [key]: event.target.value })} />;
  }

  return <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack component="form" spacing={2} noValidate aria-label={publish ? 'Publish profile' : 'Draft profile'}
      onSubmit={event => { void submit(event); }}>
      <Typography variant="h6" component="h2">{publish ? 'Review and publish' : 'Draft a profile'}</Typography>
      {publish ? <>
        <Typography>{publish.country_code} · {publish.matrix_version}</Typography>
        <Typography>Rights deadlines: {publish.rights_deadline_policy_ref}</Typography>
        <Typography>Retention: {publish.retention_policy_ref}</Typography>
        <Typography>Supplied by: {publish.supplied_by ?? 'not recorded'}</Typography>
        <Typography>Effective from {new Date(publish.effective_from).toLocaleString()}</Typography>
        <Typography>Reason: {publish.reason}</Typography>
        {field('decision', 'Decision source (document title and date)', 200)}
      </> : <>
        {base && <Typography>Replacing the profile published with {base.decision_ref}</Typography>}
        {field('country_code', 'Country code (two letters)', 2)}
        {field('matrix_version', 'Matrix version', 50)}
        {field('rights_deadline_policy_ref', 'Rights deadline reference', 200)}
        {field('retention_policy_ref', 'Retention reference', 200)}
        {field('supplied_by', 'Who supplied the matrix', 200)}
        {field('effective', 'Effective from (your local time)', 30, 'datetime-local')}
        {field('reason', 'Reason', 500)}
      </>}
      {!online && <Alert severity="warning">Reconnect before submitting. Nothing is queued.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" disabled={!online || saving}>
          {saving ? 'Saving…' : publish ? 'Publish' : 'Save draft'}
        </Button>
        <Button onClick={close} disabled={saving}>Cancel</Button>
      </Stack>
    </Stack>
  </Paper>;
}
