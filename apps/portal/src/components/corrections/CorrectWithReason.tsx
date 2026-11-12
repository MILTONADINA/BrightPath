/**
 * Feature 41 FR-008 / US-41.4: reusable "Correct with reason" pattern.
 *
 * - The trigger and the submit action are rendered only while the caller's
 *   live capability projection admits the aggregate's correction operation
 *   (supplied by the owning domain feature; never derived from a role label
 *   or a name). The attempt state stays mounted, so a projection refresh or
 *   loss never discards an unresolved (indeterminate) attempt or mints a new
 *   idempotency key for it; the server remains the authority.
 * - The reason is mandatory; the committed prior version is always shown.
 * - Submits POST /{aggregate}/{id}/corrections with Idempotency-Key and
 *   intent_id (one per attempt, reused on any allowed repeat).
 * - Conflict and indeterminate outcomes render through the shared
 *   ViewStateBoundary (code-only mapping): conflict shows both versions via
 *   the domain resolver and keeps the typed reason; indeterminate offers no
 *   repeat, only "check outcome".
 * - A committed correction offers NO undo of any kind; correcting again is a
 *   new, reasoned version. The trigger stays available with no expiry.
 * - 48 x 48 targets, programmatic labels, focus returns to the trigger (MUI
 *   Dialog), and every status has text, never colour alone.
 */
import { useCallback, useId, useState, type ReactNode } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { backendApi } from '@/lib/backend-api';
import { ViewStateBoundary } from '@/components/states/view-state';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import type { CorrectionPayload, CorrectionPriorVersion, CorrectionSubmitResult } from './correction.types';
import type { CorrectionHttp } from './correctionClient';
import { CorrectionPriorVersionPanel } from './CorrectionPriorVersionPanel';
import { useCorrectionSubmission } from './useCorrectionSubmission';

export interface CorrectWithReasonProps {
  /** Owning domain's aggregate path relative to /api/v1, e.g. "attendance/sessions". */
  aggregatePath: string;
  recordId: string;
  /** The catalogue operation id of this aggregate's correction (from the release catalogue). */
  correctionOperationId: string;
  /** Short human name of the record, e.g. "Attendance, Grade 3B, 12 November". */
  recordLabel: string;
  priorVersion: CorrectionPriorVersion;
  /** Domain payload of the correction (never intent_id or reason). */
  buildPayload: () => CorrectionPayload;
  /** Domain-owned correction fields. */
  children?: ReactNode;
  onCommitted?: (result: CorrectionSubmitResult) => void;
  /** Domain resolver for a version conflict (load and compare both versions). */
  onCompare?: () => void;
  /** Look up the outcome of an indeterminate correction. */
  onCheckOutcome?: () => void;
  onSignIn?: () => void;
  /** Injectable transport (tests); defaults to backendApi. */
  http?: CorrectionHttp;
}

const TARGET = { minWidth: 48, minHeight: 48 } as const;

export const COMMITTED_TITLE = 'Correction saved as a new version';
export const COMMITTED_DESCRIPTION =
  'The earlier version is kept in the record history. To change this record again, correct it with a reason.';

const defaultHttp: CorrectionHttp = {
  post: (url, data, config) => backendApi.post(url, data, config),
};

export function CorrectWithReason(props: CorrectWithReasonProps) {
  const admitted = useIsOperationAdmitted(props.correctionOperationId);
  const { priorVersion, recordLabel } = props;
  const [open, setOpen] = useState(false);
  const ids = useId();
  const titleId = `${ids}-title`;
  const descId = `${ids}-desc`;
  const priorId = `${ids}-prior`;
  const reasonId = `${ids}-reason`;

  const submission = useCorrectionSubmission({
    http: props.http ?? defaultHttp,
    aggregatePath: props.aggregatePath,
    recordId: props.recordId,
    priorVersionId: priorVersion.versionId,
    buildPayload: props.buildPayload,
    onCommitted: props.onCommitted,
  });
  const { phase, outcome, reason, setReason, reasonError, canSubmit, submit, begin } = submission;

  const openDialog = useCallback(() => {
    if (!admitted) return;
    begin();
    setOpen(true);
  }, [admitted, begin]);
  const close = useCallback(() => {
    if (phase !== 'submitting') setOpen(false);
  }, [phase]);

  const editable = phase === 'editing' || phase === 'submitting' || (phase === 'outcome' && canSubmit);
  const showForm = phase !== 'committed' && (editable || outcome?.state === 'conflict');

  return (
    <>
      {admitted ? (
      <Button
        variant="outlined"
        startIcon={<EditNoteIcon aria-hidden />}
        onClick={openDialog}
        aria-haspopup="dialog"
        sx={TARGET}
      >
        Correct with reason
      </Button>
      ) : null}
      <Dialog open={open} onClose={close} aria-labelledby={titleId} aria-describedby={descId} fullWidth maxWidth="sm">
        <DialogTitle id={titleId}>{`Correct ${recordLabel}`}</DialogTitle>
        <DialogContent>
          <DialogContentText id={descId} sx={{ mb: 2 }}>
            A correction is saved as a new version with your reason. The saved version is not changed or removed.
          </DialogContentText>
          <CorrectionPriorVersionPanel prior={priorVersion} headingId={priorId} />

          {phase === 'committed' ? (
            <Box
              role="status"
              data-testid="correction-committed"
              sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', p: 2, border: 1, borderColor: 'success.main', borderRadius: 1 }}
            >
              <CheckCircleOutlineIcon aria-hidden sx={{ color: 'success.main' }} />
              <Box>
                <Typography component="p" variant="subtitle2">
                  {COMMITTED_TITLE}
                </Typography>
                <Typography component="p" variant="body2" color="text.secondary">
                  {COMMITTED_DESCRIPTION}
                </Typography>
              </Box>
            </Box>
          ) : null}

          {phase === 'outcome' && outcome ? (
            <Box sx={{ mb: 2 }} data-testid="correction-outcome">
              <ViewStateBoundary
                view={outcome}
                label="Correction outcome"
                onCompare={props.onCompare}
                onCheckOutcome={props.onCheckOutcome}
                onSignIn={props.onSignIn}
              />
            </Box>
          ) : null}

          {showForm ? (
            <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); if (admitted) void submit(); }}>
              {props.children ? <Box sx={{ mb: 2 }}>{props.children}</Box> : null}
              <TextField
                id={reasonId}
                label="Reason for correction"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                fullWidth
                multiline
                minRows={3}
                disabled={!editable || phase === 'submitting'}
                error={reasonError !== null}
                helperText={reasonError ?? 'Required. Saved with the new version and visible in the history.'}
                slotProps={{ htmlInput: { 'aria-required': true } }}
              />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={close} disabled={phase === 'submitting'} sx={TARGET}>
            {phase === 'committed' ? 'Close' : 'Cancel'}
          </Button>
          {phase !== 'committed' && canSubmit && admitted ? (
            <Button variant="contained" onClick={() => void submit()} sx={TARGET}>
              Save correction
            </Button>
          ) : null}
          {phase === 'submitting' ? (
            <Button
              variant="contained"
              disabled
              sx={TARGET}
              startIcon={<CircularProgress size={16} aria-hidden />}
            >
              Saving, not yet confirmed
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>
    </>
  );
}
