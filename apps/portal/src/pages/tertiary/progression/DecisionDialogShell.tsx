/**
 * Accessible dialog frame shared by the progression write forms. The whole
 * dialog body is one native form: Enter in a single-line field submits,
 * Escape closes (MUI Dialog), focus starts on the first field and returns to
 * the opening button on close. States: offline (submit disabled, nothing
 * queued), conflict banner (blocks the form), refusal, success.
 */
import type { FormEvent, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import BlockIcon from '@mui/icons-material/Block';

interface Props {
  open: boolean;
  titleId: string;
  title: string;
  description?: string;
  online: boolean;
  pending: boolean;
  disabled: boolean;
  blocked: boolean;
  refusalMessage: string | null;
  refusalExtra?: ReactNode;
  success: ReactNode | null;
  submitLabel: string;
  onSubmit: () => void;
  onClose: () => void;
  onReload: () => void;
  children: ReactNode;
}

export function DecisionDialogShell(props: Props) {
  const {
    open,
    titleId,
    title,
    description,
    online,
    pending,
    disabled,
    blocked,
    refusalMessage,
    refusalExtra,
    success,
    submitLabel,
    onSubmit,
    onClose,
    onReload,
    children,
  } = props;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    onSubmit();
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby={titleId}
    >
      <Box component="form" noValidate onSubmit={handleSubmit} aria-labelledby={titleId}>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {description && (
              <Typography variant="body2" color="text.secondary">
                {description}
              </Typography>
            )}
            {!online && (
              <Alert severity="info" role="status" icon={<WifiOffIcon />}>
                You are offline. Decisions can only be recorded online. Nothing was saved or
                queued.
              </Alert>
            )}
            {blocked && (
              <Alert
                severity="warning"
                role="alert"
                icon={<BlockIcon />}
                action={
                  <Button color="inherit" size="small" onClick={onReload}>
                    Reload records
                  </Button>
                }
              >
                <AlertTitle>This form is blocked</AlertTitle>
                {refusalMessage}
              </Alert>
            )}
            <Box
              component="fieldset"
              disabled={disabled}
              sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
            >
              <Stack spacing={2}>{children}</Stack>
            </Box>
            {!blocked && refusalMessage && (
              <Alert severity="error" role="alert">
                <AlertTitle>Not recorded</AlertTitle>
                {refusalMessage}
                {refusalExtra}
              </Alert>
            )}
            {success && (
              <Alert severity="success" role="status">
                <AlertTitle>Recorded</AlertTitle>
                {success}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            {success ? 'Close' : 'Cancel'}
          </Button>
          {!success && (
            <Button type="submit" variant="contained" disabled={disabled}>
              {pending ? 'Recording…' : submitLabel}
            </Button>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
}

/** Plain-language notice preview: outcome and next step only, no evidence detail. */
export function NoticePreview({ lines }: { lines: string[] }) {
  return (
    <Box
      aria-label="Notice preview"
      role="region"
      sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}
    >
      <Typography variant="subtitle2" component="h3">
        Notice preview
      </Typography>
      {lines.map((line) => (
        <Typography key={line} variant="body2" sx={{ mt: 0.5 }}>
          {line}
        </Typography>
      ))}
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
        Preview only. The official notice reference and appeal date are set by the backend from
        the approved policy when the decision is recorded.
      </Typography>
    </Box>
  );
}
