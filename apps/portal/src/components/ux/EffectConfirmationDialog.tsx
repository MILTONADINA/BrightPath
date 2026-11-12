/**
 * Feature 40 FR-008 / FR-010: high-impact confirmation dialog.
 *
 * Shows the exact subject, amount and effect from ONE server preview
 * projection and sends that projection's `effect_digest` back as
 * `confirmed_effect_digest`. The backend recomputes it after a fresh
 * authorization check; a mismatch answers 409 UX.CONFIRMATION.STALE and this
 * dialog asks the user to review again. No local biometric, modal label or
 * client flag is authority.
 *
 * Accessibility: MUI Dialog traps focus and returns it to the opener (or to
 * `returnFocusRef`); the exact-literal destructive check is a labelled text
 * field inside a form, so it is completed and submitted with the keyboard
 * only; reduced-motion users get no transition.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useId, useRef, type FormEvent, type RefObject } from 'react';
import { autoCompleteFor } from '@/lib/ux/ux-contracts';
import { UX_COPY } from '@/lib/ux/ux-copy';
import {
  effectSummary,
  formatMinorAmount,
  isConfirmablePreview,
  type UxEffectPreview,
  type UxReconcileResult,
} from '@/lib/ux/ux-effect-confirmation';
import { OutcomeUnknownStatus } from './OutcomeUnknownStatus';
import { PendingMutationStatus } from './PendingMutationStatus';
import { useEffectConfirmation, type UxEffectCommitter } from './useEffectConfirmation';

export interface EffectConfirmationDialogProps {
  open: boolean;
  /** The server preview projection; null while it loads or when it failed. */
  preview: UxEffectPreview | null;
  previewLoading?: boolean;
  onClose: () => void;
  /** Sends `{ intent_id, confirmed_effect_digest }` with the Idempotency-Key. */
  onCommit: UxEffectCommitter;
  /** Refetch the preview after a stale answer (fresh details, fresh digest). */
  onReviewAgain: () => Promise<void> | void;
  onCommitted?: (result: unknown) => void;
  /** The original reference of an unknown outcome; the host should keep showing check status. */
  onUnknownOutcome?: (reference: string) => void;
  /** Reconcile an unknown outcome by its original reference. */
  onCheckStatus?: (reference: string) => Promise<UxReconcileResult>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  mintIntentId?: () => string;
  locale?: string;
}

const TARGET = { minHeight: 48, minWidth: 48 } as const;

export function EffectConfirmationDialog(props: EffectConfirmationDialogProps) {
  const { open, preview, previewLoading = false, onClose, onCommit, onReviewAgain, onCommitted, onUnknownOutcome, onCheckStatus, returnFocusRef, mintIntentId, locale = 'en' } = props;
  const titleId = useId();
  const descId = useId();
  const literalId = useId();
  const literalRef = useRef<HTMLInputElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const flow = useEffectConfirmation({
    preview,
    onCommit,
    mintIntentId,
    onUnknownOutcome,
    onCommitted: (result) => {
      onCommitted?.(result);
      onClose();
    },
  });
  const confirmable = isConfirmablePreview(preview);
  const pending = flow.phase === 'pending';

  const handleClose = () => {
    if (pending) return; // the status must stay visible until the backend answers
    onClose();
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void flow.submit();
  };
  const handleReviewAgain = async () => {
    await onReviewAgain();
    flow.markReviewed();
    // The review button unmounts; keep keyboard focus inside the dialog on the next step.
    requestAnimationFrame(() => (literalRef.current ?? confirmRef.current)?.focus());
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      aria-labelledby={titleId}
      aria-describedby={descId}
      transitionDuration={reducedMotion ? 0 : undefined}
      fullWidth
      maxWidth="sm"
      slotProps={{
        transition: {
          onExited: () => {
            // An unknown outcome keeps its original reference and intent: reopening
            // must show check status again, never mint a new attempt.
            if (flow.phase !== 'unknown') flow.reset();
            returnFocusRef?.current?.focus();
          },
        },
      }}
      data-ux-dialog="effect-confirmation"
    >
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <DialogTitle id={titleId}>
          {UX_COPY.confirmation.titlePrefix}: {confirmable ? preview.effect_label : '…'}
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {!confirmable ? (
            <Alert severity={previewLoading ? 'info' : 'error'} id={descId}>
              {previewLoading ? UX_COPY.confirmation.loading : UX_COPY.confirmation.unavailable}
            </Alert>
          ) : (
            <>
              <Typography id={descId} component="p" sx={{ fontWeight: 600 }} data-ux-effect-summary>
                {effectSummary(preview, locale)}
              </Typography>
              <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'minmax(6rem, auto) 1fr', gap: 1 }}>
                <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.subject}</Box>
                <Box component="dd" sx={{ m: 0 }} data-ux-effect-subject>{preview.subject_label}</Box>
                {preview.amount_minor !== null && preview.currency ? (
                  <>
                    <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.amount}</Box>
                    <Box component="dd" sx={{ m: 0 }} dir="ltr" data-ux-effect-amount>
                      {formatMinorAmount(preview.amount_minor, preview.currency, locale)}
                    </Box>
                  </>
                ) : null}
                <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.effect}</Box>
                <Box component="dd" sx={{ m: 0 }} data-ux-effect-kind>{preview.effect_label}</Box>
              </Box>
              {preview.destructive_literal && flow.phase !== 'unknown' ? (
                <TextField
                  id={literalId}
                  label={UX_COPY.confirmation.literalLabel(preview.destructive_literal)}
                  helperText={UX_COPY.confirmation.literalHelp}
                  inputRef={literalRef}
                  value={flow.literal}
                  onChange={(e) => flow.setLiteral(e.target.value)}
                  autoComplete={autoCompleteFor('destructive_confirmation')}
                  required
                  fullWidth
                  slotProps={{ htmlInput: { autoCapitalize: 'off', spellCheck: false, readOnly: pending, 'data-ux-literal': true } }}
                />
              ) : null}
            </>
          )}
          {flow.phase === 'stale' ? (
            <Alert severity="warning" data-ux-confirmation="stale">
              {UX_COPY.confirmation.stale}
            </Alert>
          ) : null}
          {flow.phase === 'field_errors' ? <Alert severity="error">{UX_COPY.confirmation.fieldErrors}</Alert> : null}
          {flow.phase === 'failed' ? <Alert severity="error">{UX_COPY.confirmation.failed}</Alert> : null}
          {flow.phase === 'unknown' && flow.reference ? (
            onCheckStatus ? (
              <OutcomeUnknownStatus reference={flow.reference} onCheckStatus={onCheckStatus} headingLevel="h3" />
            ) : (
              <Alert severity="warning">
                {UX_COPY.outcomeUnknown.body} {UX_COPY.outcomeUnknown.referenceLabel}: <bdi dir="ltr">{flow.reference}</bdi>
              </Alert>
            )
          ) : null}
          <PendingMutationStatus phase={pending ? 'pending' : 'idle'} />
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2 }}>
          <Button onClick={handleClose} disabled={pending} sx={TARGET}>
            {UX_COPY.confirmation.cancel}
          </Button>
          {flow.phase === 'stale' ? (
            <Button variant="contained" autoFocus onClick={() => void handleReviewAgain()} sx={TARGET}>
              {UX_COPY.confirmation.reviewAgain}
            </Button>
          ) : null}
          {flow.phase !== 'stale' && flow.phase !== 'unknown' && confirmable ? (
            <Button
              type="submit"
              variant="contained"
              color={preview.destructive_literal ? 'error' : 'primary'}
              disabled={!flow.canConfirm}
              ref={confirmRef}
              sx={TARGET}
              data-ux-confirm
            >
              {UX_COPY.confirmation.titlePrefix}: {effectSummary(preview, locale)}
            </Button>
          ) : null}
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export default EffectConfirmationDialog;
