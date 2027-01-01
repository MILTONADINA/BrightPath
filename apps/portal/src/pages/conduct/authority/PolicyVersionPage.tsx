/** /admin/conduct/policy: feature 60 FR-025, one holder drafts the acting school's policy, another publishes. */
import { useRef, useState, type FormEvent } from 'react';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { useQueryClient } from '@tanstack/react-query';
import {
  draftConductPolicy,
  type ConductPolicyBody,
} from '@/lib/api/disciplinary/conduct-authority';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { AuthorityFrame } from './AuthorityFrame';
import { PolicyDrafts } from './PolicyDrafts';
import { policyErrorText } from './authority-copy';

const PUBLISH_CAPABILITY = 'conduct.policy.publish';

const EMPTY = {
  jurisdiction: '',
  from: '',
  until: '',
  proof: '',
  appeal: '',
  cell: '',
  outcomes: '',
};

const instant = (day: string) => new Date(`${day}T00:00:00`).toISOString();

/** Only what was filled in is sent: the server applies no default. */
function bodyOf(schoolId: string, form: typeof EMPTY): Omit<ConductPolicyBody, 'intent_id'> {
  const outcomes = form.outcomes
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return {
    organization_id: schoolId,
    jurisdiction: form.jurisdiction.trim(),
    effective_from: instant(form.from),
    ...(form.until ? { effective_until: instant(form.until) } : {}),
    ...(form.proof.trim() ? { proof_standard: form.proof.trim() } : {}),
    ...(form.appeal ? { appeal_window_days: Number(form.appeal) } : {}),
    ...(form.cell ? { aggregate_min_cell_size: Number(form.cell) } : {}),
    ...(outcomes.length ? { allowed_outcome_types: outcomes } : {}),
  };
}

function PolicyForm({ schoolId }: { schoolId: string }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // FR-027: one intent per content, so a retry after a failure writes nothing twice.
  const intent = useRef<{ key: string; id: string } | null>(null);
  const field = (name: keyof typeof EMPTY, label: string, extra: object = {}) => (
    <TextField
      label={label}
      value={form[name]}
      onChange={(event) => {
        setSaved(false);
        setForm({ ...form, [name]: event.target.value });
      }}
      {...extra}
    />
  );
  const day = { type: 'date', slotProps: { inputLabel: { shrink: true } } };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = bodyOf(schoolId, form);
      const key = JSON.stringify(body);
      if (intent.current?.key !== key) intent.current = { key, id: crypto.randomUUID() };
      await draftConductPolicy({ intent_id: intent.current.id, ...body });
      intent.current = null;
      setForm(EMPTY);
      setSaved(true);
      void client.invalidateQueries({ queryKey: ['conduct-policy-drafts', schoolId] });
    } catch (failure) {
      setError(policyErrorText(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack
      component="form"
      spacing={2}
      sx={{ maxWidth: 560 }}
      onSubmit={(event: FormEvent) => void submit(event)}
    >
      {field('jurisdiction', 'Jurisdiction', {
        required: true,
        slotProps: { htmlInput: { maxLength: 60 } },
      })}
      {field('from', 'In force from', { ...day, required: true })}
      {field('until', 'In force until (optional)', day)}
      {field('proof', 'Proof standard (optional)', {
        slotProps: { htmlInput: { maxLength: 200 } },
      })}
      {field('appeal', 'Appeal window in days (optional)', {
        type: 'number',
        slotProps: { htmlInput: { min: 1, max: 365 } },
      })}
      {field('cell', 'Smallest group shown in totals (optional)', {
        type: 'number',
        slotProps: { htmlInput: { min: 1, max: 1000 } },
      })}
      {field('outcomes', 'Permitted outcome types, one per line (optional)', {
        multiline: true,
        minRows: 3,
      })}
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {saved && <Alert severity="success">Draft saved. A second person publishes it.</Alert>}
      <Button
        type="submit"
        variant="contained"
        disabled={busy}
        sx={{ justifySelf: 'start', minBlockSize: 48 }}
      >
        Save draft
      </Button>
    </Stack>
  );
}

export default function PolicyVersionPage() {
  const allowed = projectionAdmits(useCapabilityProjection(), PUBLISH_CAPABILITY);
  return (
    <AuthorityFrame title="Conduct policy" allowed={allowed}>
      {(schoolId) => (
        <>
          <PolicyForm schoolId={schoolId} />
          <PolicyDrafts schoolId={schoolId} />
        </>
      )}
    </AuthorityFrame>
  );
}
