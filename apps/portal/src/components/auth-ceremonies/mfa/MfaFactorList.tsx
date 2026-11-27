/**
 * Factors set up during this visit, with Replace and Remove actions.
 * Holds only the provider factor id and the user's own label, never any
 * factor secret. Removal asks for confirmation in a dialog (focus returns to
 * the trigger, Escape closes it) because it signs the principal out everywhere.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { MFA_MESSAGES } from './mfa-messages';

export interface SessionFactor {
  factorId: string;
  name: string;
  verified: boolean;
}

interface Props {
  factors: readonly SessionFactor[];
  busy: boolean;
  disabled?: boolean;
  onReplace: (factor: SessionFactor) => void;
  onRemove: (factor: SessionFactor) => Promise<void>;
}

export function MfaFactorList({ factors, busy, disabled = false, onReplace, onRemove }: Props) {
  const [confirming, setConfirming] = useState<SessionFactor | null>(null);

  const confirm = async () => {
    const target = confirming;
    setConfirming(null);
    if (target) await onRemove(target);
  };

  return (
    <Box component="section" aria-labelledby="mfa-factor-list-title">
      <Typography id="mfa-factor-list-title" variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {MFA_MESSAGES.factorsHeading}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
        {MFA_MESSAGES.factorsScope}
      </Typography>
      {factors.length === 0 ? (
        <Typography>{MFA_MESSAGES.factorsEmpty}</Typography>
      ) : (
        <List disablePadding>
          {factors.map((factor) => (
            <ListItem
              key={factor.factorId}
              divider
              sx={{ flexWrap: 'wrap', gap: 1, paddingInline: 0 }}
            >
              <ListItemText primary={factor.name} sx={{ flex: '1 1 160px' }} />
              <Chip
                size="small"
                label={factor.verified ? MFA_MESSAGES.verifiedChip : MFA_MESSAGES.pendingChip}
                color={factor.verified ? 'success' : 'default'}
                variant={factor.verified ? 'filled' : 'outlined'}
              />
              <Stack direction="row" spacing={1}>
                <Button
                  variant="outlined"
                  onClick={() => onReplace(factor)}
                  disabled={busy || disabled || !factor.verified}
                  aria-label={`${MFA_MESSAGES.replace} ${factor.name}`}
                  sx={{ minHeight: 48 }}
                >
                  {MFA_MESSAGES.replace}
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => setConfirming(factor)}
                  disabled={busy || disabled}
                  aria-label={`${MFA_MESSAGES.remove} ${factor.name}`}
                  sx={{ minHeight: 48 }}
                >
                  {MFA_MESSAGES.remove}
                </Button>
              </Stack>
            </ListItem>
          ))}
        </List>
      )}
      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        aria-labelledby="mfa-remove-title"
        aria-describedby="mfa-remove-body"
      >
        <DialogTitle id="mfa-remove-title">{MFA_MESSAGES.removeTitle}</DialogTitle>
        <DialogContent>
          <DialogContentText id="mfa-remove-body">{MFA_MESSAGES.removeBody}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)} autoFocus sx={{ minHeight: 48 }}>
            {MFA_MESSAGES.keep}
          </Button>
          <Button color="error" variant="contained" onClick={() => void confirm()} sx={{ minHeight: 48 }}>
            {MFA_MESSAGES.removeConfirm}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
