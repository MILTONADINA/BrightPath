/**
 * feature-17 Linkage review (Screen Requirements, BP-EMPLOYMENT-IDENTITY-LINK-001):
 * possible-duplicate signals and the proof form. Matching names, emails or
 * identifiers never link records and there is deliberately no merge control.
 * States: empty, pending, verified.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  EMPLOYMENT_LINKAGE_KINDS,
  EMPLOYMENT_LINKAGE_SCOPES,
  recordEmploymentLinkage,
  type EmploymentLinkageKind,
  type EmploymentLinkageScope,
  type HrLinkageRecord,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentEmpty, EmploymentErrorAlert, EmploymentLoading, wrapTextSx } from './EmploymentStatePanels';
import { useDraftIntent } from './useDraftIntent';
import { isUuid, type FieldErrors } from './employmentForm';

export interface PossibleDuplicateSignal {
  id: string;
  /** Plain description of what matched, e.g. "Same work email". */
  description: string;
}

export interface LinkageReviewProps {
  organizationId: string;
  online: boolean;
  /** No signal source exists yet; an empty list is rendered as an empty state. */
  signals?: readonly PossibleDuplicateSignal[];
}

const KIND_LABELS: Record<EmploymentLinkageKind, string> = {
  person_account: 'Person to application account',
  person_employment: 'Person to employment',
  employment_payee: 'Employment to payee',
};

const SCOPE_LABELS: Record<EmploymentLinkageScope, string> = {
  LEAF: 'This school only',
  TENANT: 'Whole organisation',
};

interface LinkDraft {
  kind: EmploymentLinkageKind;
  scope_kind: EmploymentLinkageScope;
  left_ref: string;
  right_ref: string;
  proof_ref: string;
  verified_by: string;
}

const EMPTY: LinkDraft = {
  kind: 'person_employment', scope_kind: 'LEAF', left_ref: '', right_ref: '', proof_ref: '', verified_by: '',
};

function validate(draft: LinkDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (!isUuid(draft.left_ref)) errors.left_ref = 'Enter the first record reference.';
  if (!isUuid(draft.right_ref)) errors.right_ref = 'Enter the second record reference.';
  if (!isUuid(draft.verified_by)) errors.verified_by = 'Enter the verifier reference.';
  const proof = draft.proof_ref.trim();
  if (proof.length < 1 || proof.length > 200) errors.proof_ref = 'Enter the proof reference.';
  return errors;
}

export function LinkageReview({ organizationId, online, signals = [] }: LinkageReviewProps) {
  const [draft, setDraft] = useState<LinkDraft>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState<HrLinkageRecord[]>([]);
  const intent = useDraftIntent();
  const set = (key: keyof LinkDraft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = validate(draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online) return;
    const body = {
      kind: draft.kind,
      scope_kind: draft.scope_kind,
      organization_id: organizationId,
      left_ref: draft.left_ref.trim(),
      right_ref: draft.right_ref.trim(),
      proof_ref: draft.proof_ref.trim(),
      verified_by: draft.verified_by.trim(),
    };
    setPending(true);
    setError(null);
    try {
      const record = await recordEmploymentLinkage(intent.intentFor(body), body);
      setVerified((list) => [record, ...list]);
      setDraft(EMPTY);
      intent.reset();
    } catch (e: unknown) {
      setError(classifyEmploymentError(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="linkage-review-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="linkage-review-heading" variant="h6" component="h3">Linkage review</Typography>
      <Typography variant="body2">
        Records are linked only by a recorded proof and a verifier. Matching names, emails or
        identification numbers never link or merge records, and there is no merge action.
      </Typography>

      <Box component="section" aria-labelledby="duplicate-signals-heading">
        <Typography id="duplicate-signals-heading" variant="subtitle1" component="h4">Possible duplicates</Typography>
        {signals.length === 0 ? (
          <EmploymentEmpty>No possible-duplicate signals to review.</EmploymentEmpty>
        ) : (
          <Box component="ul" sx={{ pl: 3, m: 0 }}>
            {signals.map((s) => (
              <Typography component="li" variant="body2" key={s.id} sx={wrapTextSx}>{s.description}</Typography>
            ))}
          </Box>
        )}
      </Box>

      <Box component="form" noValidate onSubmit={(e) => void submit(e)} aria-label="Record a verified link" sx={{ display: 'grid', gap: 2 }}>
        {error && <EmploymentErrorAlert error={error} />}
        <TextField select label="Kind of link" required value={draft.kind} onChange={(e) => set('kind', e.target.value)}>
          {EMPLOYMENT_LINKAGE_KINDS.map((k) => <MenuItem key={k} value={k}>{KIND_LABELS[k]}</MenuItem>)}
        </TextField>
        <TextField select label="Applies to" required value={draft.scope_kind} onChange={(e) => set('scope_kind', e.target.value)}>
          {EMPLOYMENT_LINKAGE_SCOPES.map((s) => <MenuItem key={s} value={s}>{SCOPE_LABELS[s]}</MenuItem>)}
        </TextField>
        <TextField label="First record reference" required value={draft.left_ref}
          onChange={(e) => set('left_ref', e.target.value)} error={!!fieldErrors.left_ref} helperText={fieldErrors.left_ref} />
        <TextField label="Second record reference" required value={draft.right_ref}
          onChange={(e) => set('right_ref', e.target.value)} error={!!fieldErrors.right_ref} helperText={fieldErrors.right_ref} />
        <TextField label="Proof reference" required value={draft.proof_ref}
          onChange={(e) => set('proof_ref', e.target.value)} error={!!fieldErrors.proof_ref}
          helperText={fieldErrors.proof_ref ?? 'Where the proof is held, for example a file number.'}
          slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label="Verified by (someone other than you)" required value={draft.verified_by}
          onChange={(e) => set('verified_by', e.target.value)} error={!!fieldErrors.verified_by} helperText={fieldErrors.verified_by} />
        <Box>
          <Button type="submit" variant="contained" disabled={pending || !online}>Record verified link</Button>
        </Box>
      </Box>

      {pending && <EmploymentLoading label="Recording link (pending)…" />}
      {!pending && verified.length === 0 && <EmploymentEmpty>No links recorded on this page.</EmploymentEmpty>}
      {verified.length > 0 && (
        <Box component="ul" aria-label="Verified links" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
          {verified.map((v) => (
            <Alert component="li" key={v.id} severity="success" role="status">
              Verified link recorded: {KIND_LABELS[v.kind] ?? v.kind}.
            </Alert>
          ))}
        </Box>
      )}
    </Box>
  );
}
