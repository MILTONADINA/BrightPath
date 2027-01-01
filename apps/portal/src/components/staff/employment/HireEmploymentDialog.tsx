/**
 * feature-17 Hire dialog (Screen Requirements): person, school (leaf), start
 * date and contract-proof class. Hiring grants no access; the grant is a
 * separate workflow (ManageRolesDialog). States: validation, conflict that
 * keeps the draft, success with "no access granted yet".
 */
import { useId, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  createEmployment,
  EMPLOYMENT_PROOF_CLASSES,
  type EmploymentProofClass,
  type HrEmploymentCreateResult,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentErrorAlert } from './EmploymentStatePanels';
import { wrapTextSx } from './EmploymentStatePanels.helpers';
import { useDraftIntent } from './useDraftIntent';
import { PROOF_CLASS_LABELS, validateProof, validatePeriod, type FieldErrors } from './employmentForm';

export interface HireEmploymentDialogProps {
  open: boolean;
  onClose: () => void;
  staffId: string;
  personName: string;
  organizationId: string;
  online: boolean;
  onHired: (result: HrEmploymentCreateResult) => void;
  onOpenGrantWorkflow?: () => void;
  /** Shown in place of the school id. */
  schoolName?: string;
}

interface HireDraft {
  effective_from: string;
  effective_to: string;
  terms_ref: string;
  proof_class: EmploymentProofClass;
  proof_issuer: string;
  proof_date: string;
}

const EMPTY_DRAFT: HireDraft = {
  effective_from: '',
  effective_to: '',
  terms_ref: '',
  proof_class: 'paper_held_by_school',
  proof_issuer: '',
  proof_date: '',
};

export function HireEmploymentDialog(props: HireEmploymentDialogProps) {
  const { open, onClose, staffId, personName, organizationId, online } = props;
  const titleId = useId();
  const noteId = useId();
  const [draft, setDraft] = useState<HireDraft>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hired, setHired] = useState<HrEmploymentCreateResult | null>(null);
  const intent = useDraftIntent();

  const set = (key: keyof HireDraft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const close = () => {
    if (submitting) return;
    setDraft(EMPTY_DRAFT);
    setFieldErrors({});
    setError(null);
    setHired(null);
    intent.reset();
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = { ...validatePeriod(draft.effective_from, draft.effective_to), ...validateProof(draft) };
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await createEmployment(intent.intentFor({ staffId, organizationId, draft }), {
        staff_id: staffId,
        organization_id: organizationId,
        effective_from: draft.effective_from,
        ...(draft.effective_to ? { effective_to: draft.effective_to } : {}),
        ...(draft.terms_ref.trim() ? { terms_ref: draft.terms_ref.trim() } : {}),
        proof_class: draft.proof_class,
        proof_issuer: draft.proof_issuer.trim(),
        proof_date: draft.proof_date,
      });
      setHired(result);
      props.onHired(result);
    } catch (e: unknown) {
      // The draft stays on screen for every refusal (overlap, wrong school, proof).
      setError(classifyEmploymentError(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby={titleId} aria-describedby={noteId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>Record employment</DialogTitle>
      <Box component="form" noValidate onSubmit={(e) => void submit(e)}>
        <DialogContent dividers>
          {/* Static explanatory note, not a live alert: MUI Alert defaults to
              role="alert", which would both announce unchanging policy text as
              an alert and shadow the error alert's role for assistive tech and
              tests. Repo convention: <Alert severity="info" role="note">. */}
          <Alert severity="info" role="note" id={noteId} sx={{ mb: 2 }}>
            Recording employment grants no access to BrightPath. Access is granted separately.{' '}
            {props.onOpenGrantWorkflow && (
              <Button size="small" onClick={props.onOpenGrantWorkflow} sx={{ verticalAlign: 'baseline' }}>
                Open role grants
              </Button>
            )}
          </Alert>
          {hired ? (
            <Alert severity="success" role="status">
              Employment recorded. No access granted yet.
            </Alert>
          ) : (
            <Box sx={{ display: 'grid', gap: 2 }}>
              {error && <EmploymentErrorAlert error={error} />}
              <Box>
                <Typography variant="caption" color="text.secondary" component="p">Person</Typography>
                <Typography variant="body1" sx={wrapTextSx}>{personName}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" component="p">School</Typography>
                <Typography variant="body2" sx={wrapTextSx}>{props.schoolName ?? organizationId}</Typography>
              </Box>
              <TextField
                label="Start date (YYYY-MM-DD)" type="date" required value={draft.effective_from}
                onChange={(e) => set('effective_from', e.target.value)}
                error={!!fieldErrors.effective_from} helperText={fieldErrors.effective_from}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="End date, if fixed (YYYY-MM-DD)" type="date" value={draft.effective_to}
                onChange={(e) => set('effective_to', e.target.value)}
                error={!!fieldErrors.effective_to} helperText={fieldErrors.effective_to ?? 'Leave empty for no fixed end.'}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Terms reference (optional)" value={draft.terms_ref}
                onChange={(e) => set('terms_ref', e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200 } }}
              />
              <TextField
                select label="Contract proof" required value={draft.proof_class}
                onChange={(e) => set('proof_class', e.target.value)}
              >
                {EMPLOYMENT_PROOF_CLASSES.map((c) => (
                  <MenuItem key={c} value={c}>{PROOF_CLASS_LABELS[c]}</MenuItem>
                ))}
              </TextField>
              <TextField
                label="Proof issued by" required value={draft.proof_issuer}
                onChange={(e) => set('proof_issuer', e.target.value)}
                error={!!fieldErrors.proof_issuer} helperText={fieldErrors.proof_issuer}
                slotProps={{ htmlInput: { maxLength: 200 } }}
              />
              <TextField
                label="Proof date (YYYY-MM-DD)" type="date" required value={draft.proof_date}
                onChange={(e) => set('proof_date', e.target.value)}
                error={!!fieldErrors.proof_date} helperText={fieldErrors.proof_date}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={submitting}>{hired ? 'Close' : 'Cancel'}</Button>
          {!hired && (
            <Button type="submit" variant="contained" disabled={submitting || !online}>
              {submitting ? 'Recording…' : 'Record employment'}
            </Button>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
}
