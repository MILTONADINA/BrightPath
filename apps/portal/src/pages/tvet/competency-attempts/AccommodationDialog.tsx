/**
 * Record an approved accessible alternative or accommodation (FR-006). Only
 * the alternatives the effective rule defines are offered; each keeps the
 * component it stands in for (required evidence and assessor authority are
 * preserved). An approval reference is mandatory; the server refuses a record
 * without approval (COMPETENCY.ACCOMMODATION_UNAPPROVED). Records are
 * append-only: a withdrawal is a new record that supersedes the approval.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useApproveCompetencyAccommodation } from '@/hooks/useTvet/competencyAttempts';
import {
  competencyErrorCode,
  competencyErrorDetails,
  newCompetencyIntentId,
  type CompetencyAccommodation,
  type CompetencyRuleVersionView,
  type CompetencyUnitVersionView,
} from './competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  describeCompetencyRefusal,
  useCompetencyOnline,
  type CompetencyRefusal,
} from './competency-copy';

export interface AccommodationDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  studentId: string;
  unitVersion: CompetencyUnitVersionView;
  rule: CompetencyRuleVersionView | null;
  /** Existing approval records (for a withdrawal); may be empty. */
  existing: CompetencyAccommodation[];
  onRecorded: (record: CompetencyAccommodation) => void;
}

type Mode = 'approve' | 'withdraw';

export function AccommodationDialog({
  open,
  onClose,
  organizationId,
  studentId,
  unitVersion,
  rule,
  existing,
  onRecorded,
}: AccommodationDialogProps) {
  const online = useCompetencyOnline();
  const mutation = useApproveCompetencyAccommodation();
  const [mode, setMode] = useState<Mode>('approve');
  const [accommodationKey, setAccommodationKey] = useState('');
  const [supersedes, setSupersedes] = useState('');
  const [approvalReference, setApprovalReference] = useState('');
  const [intentId, setIntentId] = useState(newCompetencyIntentId);
  const [touched, setTouched] = useState(false);
  const [refusal, setRefusal] = useState<CompetencyRefusal | null>(null);
  const [recorded, setRecorded] = useState<CompetencyAccommodation | null>(null);

  const activeRule = rule !== null && rule.id === unitVersion.rule_version_id ? rule : null;
  const withdrawable = existing.filter(
    (a) => !a.withdrawn && !existing.some((o) => o.supersedes === a.id),
  );
  const target = withdrawable.find((a) => a.id === supersedes);
  const key = mode === 'withdraw' ? (target?.accommodation_key ?? '') : accommodationKey;
  const referenceMissing = approvalReference.trim() === '';

  const fresh = () => {
    setIntentId(newCompetencyIntentId());
    setRefusal(null);
  };

  const close = () => {
    setMode('approve');
    setAccommodationKey('');
    setSupersedes('');
    setApprovalReference('');
    setTouched(false);
    setRecorded(null);
    fresh();
    onClose();
  };

  const canSubmit = activeRule !== null && online && !mutation.isPending && key !== '' && !referenceMissing;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit || !activeRule) return;
    setRefusal(null);
    try {
      const record = await mutation.mutateAsync({
        organizationId,
        intentId,
        studentId,
        unitVersionId: unitVersion.id,
        ruleVersionId: activeRule.id,
        accommodationKey: key,
        approvalReference: approvalReference.trim(),
        withdrawn: mode === 'withdraw',
        supersedes: mode === 'withdraw' ? supersedes : null,
      });
      setRecorded(record);
      onRecorded(record);
    } catch (error) {
      const result = describeCompetencyRefusal(error);
      if (competencyErrorCode(error) === 'COMPETENCY.ACCOMMODATION_UNAPPROVED') {
        const missing = competencyErrorDetails(error).missing;
        if (typeof missing === 'string' && missing !== 'accommodation_approval') {
          result.message = `${result.message} (${missing})`;
        }
      }
      setRefusal(result);
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="accommodation-title">
      <DialogTitle id="accommodation-title">Record approved accommodation</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">
            An accommodation changes only the evidence form. The component, its required evidence and who may assess it stay
            the same.
          </Typography>
          {!activeRule && (
            <Alert severity="warning" role="alert">
              The rule for this unit could not be loaded, so its permitted alternatives are unknown. Recording is disabled.
            </Alert>
          )}
          {activeRule && activeRule.accommodations.length === 0 && (
            <Alert severity="info">Rule version {activeRule.version} defines no accessible alternatives.</Alert>
          )}
          <TextField
            select
            label="Action"
            value={mode}
            disabled={recorded !== null}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              fresh();
            }}
          >
            <MenuItem value="approve">Record an approval</MenuItem>
            <MenuItem value="withdraw" disabled={withdrawable.length === 0}>Withdraw an approval</MenuItem>
          </TextField>
          {mode === 'approve' ? (
            <TextField
              select
              label="Alternative"
              value={accommodationKey}
              disabled={!activeRule || recorded !== null}
              onChange={(e) => {
                setAccommodationKey(e.target.value);
                fresh();
              }}
            >
              {(activeRule?.accommodations ?? []).map((a) => (
                <MenuItem key={a.key} value={a.key}>
                  {a.key}: {a.evidenceForm} for {a.componentKey}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <TextField
              select
              label="Approval to withdraw"
              value={supersedes}
              disabled={recorded !== null}
              onChange={(e) => {
                setSupersedes(e.target.value);
                fresh();
              }}
            >
              {withdrawable.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.accommodation_key} ({a.approval_reference})
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            label="Approval reference"
            required
            value={approvalReference}
            disabled={recorded !== null}
            inputProps={{ maxLength: 200 }}
            error={touched && referenceMissing}
            helperText={
              touched && referenceMissing
                ? 'An approval reference is required. An accommodation without approval is refused.'
                : 'The reference of the approval decision, for example the approval record number.'
            }
            onChange={(e) => {
              setApprovalReference(e.target.value);
              fresh();
            }}
          />
          {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
          {refusal && (
            <Alert severity={refusal.kind === 'denied' ? 'error' : 'warning'} role="alert">
              {refusal.message}
            </Alert>
          )}
          {recorded && (
            <Alert severity="success" role="status">
              {recorded.withdrawn ? 'The approval was withdrawn.' : 'The accommodation approval was recorded.'}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{recorded ? 'Close' : 'Cancel'}</Button>
        {!recorded && (
          <Button variant="contained" onClick={() => { void submit(); }} disabled={!online || mutation.isPending || !activeRule}>
            {mutation.isPending ? 'Saving…' : refusal?.kind === 'error' ? 'Retry' : 'Record'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
