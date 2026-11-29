/**
 * feature-17 Employment terms (Screen Requirements): version timeline and
 * "add version" with a reason. Terms change only by appending a version
 * (BP-EMPLOYMENT-TERMS-001); wrong-school and overlap refusals are shown as
 * plain reasons and the conflict state keeps the draft.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  addEmploymentVersion,
  type HrEmploymentVersionRecord,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentEmpty, EmploymentErrorAlert } from './EmploymentStatePanels';
import { isoDate, wrapTextSx } from './EmploymentStatePanels.helpers';
import { useDraftIntent } from './useDraftIntent';
import { validatePeriod, validateProof, validateReason, type FieldErrors } from './employmentForm';

export interface EmploymentTermsTimelineProps {
  employmentId: string;
  versions: readonly HrEmploymentVersionRecord[];
  online: boolean;
  onVersionAdded: (version: HrEmploymentVersionRecord) => void;
}

interface VersionDraft {
  effective_from: string;
  effective_to: string;
  terms_ref: string;
  reason: string;
  proof_issuer: string;
  proof_date: string;
}

const EMPTY: VersionDraft = {
  effective_from: '', effective_to: '', terms_ref: '', reason: '', proof_issuer: '', proof_date: '',
};

export function EmploymentTermsTimeline(props: EmploymentTermsTimelineProps) {
  const { employmentId, versions, online } = props;
  const ordered = [...versions].sort((a, b) => b.version - a.version);
  const current = ordered[0];
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<VersionDraft>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const intent = useDraftIntent();
  const set = (key: keyof VersionDraft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!current) return;
    const errors = {
      ...validatePeriod(draft.effective_from, draft.effective_to),
      ...validateProof(draft),
      ...validateReason(draft.reason),
    };
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online) return;
    setSubmitting(true);
    setError(null);
    try {
      const expected = current.version;
      const version = await addEmploymentVersion(employmentId, intent.intentFor({ employmentId, expected, draft }), {
        expected_version: expected,
        effective_from: draft.effective_from,
        ...(draft.effective_to ? { effective_to: draft.effective_to } : {}),
        ...(draft.terms_ref.trim() ? { terms_ref: draft.terms_ref.trim() } : {}),
        reason: draft.reason.trim(),
        proof_class: 'paper_held_by_school',
        proof_issuer: draft.proof_issuer.trim(),
        proof_date: draft.proof_date,
      });
      props.onVersionAdded(version);
      setDraft(EMPTY);
      setAdding(false);
      intent.reset();
    } catch (e: unknown) {
      setError(classifyEmploymentError(e)); // draft is kept on every refusal
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="employment-terms-heading">
      <Typography id="employment-terms-heading" variant="h6" component="h3">Employment terms</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Terms are never overwritten. Each change is a new version with its reason. Showing versions
        recorded on this page.
      </Typography>
      {ordered.length === 0 ? (
        <EmploymentEmpty>No terms versions to show.</EmploymentEmpty>
      ) : (
        <Box component="ol" aria-label="Terms versions, newest first" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {ordered.map((v) => (
            <Box component="li" key={v.id} sx={{ borderLeft: 2, borderColor: 'divider', pl: 2, py: 1 }}>
              <Typography variant="subtitle2" component="p">
                Version {v.version}
                {v === current ? ' (current)' : ''}
              </Typography>
              <Typography variant="body2">
                From {isoDate(v.effective_from)} to {v.effective_to ? isoDate(v.effective_to) : 'no fixed end'}
              </Typography>
              {v.reason && (
                <Typography variant="body2" sx={wrapTextSx}>Reason: {v.reason}</Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
      {current && !adding && (
        <Button sx={{ mt: 1 }} onClick={() => setAdding(true)} disabled={!online}>Add version</Button>
      )}
      {current && adding && (
        <Box component="form" noValidate onSubmit={(e) => void submit(e)} aria-label="Add terms version" sx={{ display: 'grid', gap: 2, mt: 2 }}>
          {error && <EmploymentErrorAlert error={error} />}
          <TextField label="Start date of this version (YYYY-MM-DD)" type="date" required value={draft.effective_from}
            onChange={(e) => set('effective_from', e.target.value)} error={!!fieldErrors.effective_from}
            helperText={fieldErrors.effective_from} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="End date, if fixed (YYYY-MM-DD)" type="date" value={draft.effective_to}
            onChange={(e) => set('effective_to', e.target.value)} error={!!fieldErrors.effective_to}
            helperText={fieldErrors.effective_to} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Terms reference (optional)" value={draft.terms_ref}
            onChange={(e) => set('terms_ref', e.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField label="Reason for the change" required multiline minRows={2} value={draft.reason}
            onChange={(e) => set('reason', e.target.value)} error={!!fieldErrors.reason}
            helperText={fieldErrors.reason} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField label="Contract proof issued by" required value={draft.proof_issuer}
            onChange={(e) => set('proof_issuer', e.target.value)} error={!!fieldErrors.proof_issuer}
            helperText={fieldErrors.proof_issuer ?? 'Paper contract held by the school.'}
            slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField label="Proof date (YYYY-MM-DD)" type="date" required value={draft.proof_date}
            onChange={(e) => set('proof_date', e.target.value)} error={!!fieldErrors.proof_date}
            helperText={fieldErrors.proof_date} slotProps={{ inputLabel: { shrink: true } }} />
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button type="submit" variant="contained" disabled={submitting || !online}>
              {submitting ? 'Saving…' : 'Save version'}
            </Button>
            <Button onClick={() => { setAdding(false); setError(null); }} disabled={submitting}>Cancel</Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}
