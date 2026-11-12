/**
 * Feature 40 FR-008: confirmation for a destructive effect whose owning
 * feature exposes NO preview endpoint yet.
 *
 * It shows the exact subject, count/amount and effect, requires a
 * keyboard-accessible exact-literal check, and then calls `onConfirm`. It
 * sends NO `confirmed_effect_digest` (there is no server projection to bind),
 * and it is not authority: the backend still authorizes and audits each
 * delete. Once the owning feature publishes a preview projection, the host
 * switches to EffectConfirmationDialog with that digest.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useId, useState, type FormEvent, type RefObject } from 'react';
import { autoCompleteFor } from '@/lib/ux/ux-contracts';
import { UX_COPY } from '@/lib/ux/ux-copy';
import { exactLiteralMatches, formatMinorAmount } from '@/lib/ux/ux-effect-confirmation';

export interface DestructiveConfirmationDialogProps {
  open: boolean;
  /** Exact subject, e.g. "3 students: Amina Okafor, Tesfaye, Kwame Mensah". */
  subjectLabel: string;
  /** Plain consequence, e.g. "Delete student records". */
  effectLabel: string;
  amount?: { minor: string; currency: string } | null;
  /** The literal the user types; defaults to DELETE. */
  destructiveLiteral?: string;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  /** Shown when onConfirm rejected; the dialog stays open, nothing is retried automatically. */
  errorText?: string | null;
  returnFocusRef?: RefObject<HTMLElement | null>;
  locale?: string;
}

const TARGET = { minHeight: 48, minWidth: 48 } as const;

export function DestructiveConfirmationDialog(props: DestructiveConfirmationDialogProps) {
  const { open, subjectLabel, effectLabel, amount = null, destructiveLiteral = 'DELETE', onClose, onConfirm, errorText = null, returnFocusRef, locale = 'en' } = props;
  const titleId = useId();
  const descId = useId();
  const [literal, setLiteral] = useState('');
  const [pending, setPending] = useState(false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const ok = exactLiteralMatches(literal, destructiveLiteral) && literal.length > 0;

  // A different subject or effect is a different confirmation: start over.
  useEffect(() => setLiteral(''), [subjectLabel, effectLabel, open]);

  const close = () => {
    if (!pending) onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  };
  const amountText = amount ? formatMinorAmount(amount.minor, amount.currency, locale) : null;

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby={titleId}
      aria-describedby={descId}
      transitionDuration={reducedMotion ? 0 : undefined}
      fullWidth
      maxWidth="sm"
      slotProps={{ transition: { onExited: () => returnFocusRef?.current?.focus() } }}
      data-ux-dialog="destructive-confirmation"
    >
      <Box component="form" onSubmit={(e: FormEvent) => void submit(e)} noValidate autoComplete="off">
        <DialogTitle id={titleId}>
          {UX_COPY.confirmation.titlePrefix}: {effectLabel}
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="dl" id={descId} sx={{ m: 0, display: 'grid', gridTemplateColumns: 'minmax(6rem, auto) 1fr', gap: 1 }}>
            <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.subject}</Box>
            <Box component="dd" sx={{ m: 0 }} data-ux-effect-subject>{subjectLabel}</Box>
            {amountText ? (
              <>
                <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.amount}</Box>
                <Box component="dd" sx={{ m: 0 }} dir="ltr" data-ux-effect-amount>{amountText}</Box>
              </>
            ) : null}
            <Box component="dt" sx={{ fontWeight: 600 }}>{UX_COPY.confirmation.effect}</Box>
            <Box component="dd" sx={{ m: 0 }} data-ux-effect-kind>{effectLabel}</Box>
          </Box>
          <TextField
            label={UX_COPY.confirmation.literalLabel(destructiveLiteral)}
            helperText={UX_COPY.confirmation.literalHelp}
            value={literal}
            onChange={(e) => setLiteral(e.target.value)}
            autoComplete={autoCompleteFor('destructive_confirmation')}
            required
            fullWidth
            autoFocus
            slotProps={{ htmlInput: { autoCapitalize: 'off', spellCheck: false, readOnly: pending, 'data-ux-literal': true } }}
          />
          {errorText ? <Alert severity="error">{errorText}</Alert> : null}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2 }}>
          <Button onClick={close} disabled={pending} sx={TARGET}>
            {UX_COPY.confirmation.cancel}
          </Button>
          <Button type="submit" variant="contained" color="error" disabled={!ok || pending} sx={TARGET} data-ux-confirm>
            {UX_COPY.confirmation.titlePrefix}: {effectLabel}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export default DestructiveConfirmationDialog;
