/**
 * US-46.7: accommodations. The operational adjustment ("step-free access
 * needed") is the only text ordinary staff see. A protected dietary or
 * medical basis is written to the restricted partition and is never echoed
 * back by the record call. The restricted read is a separate, audited request;
 * a 404 (absent, or no restricted capability) renders as absent, with no
 * hint of which it was.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAlumniAccommodationBasis, useRecordAlumniAccommodation } from '@/hooks/useAlumniEventOperations';
import { classifyAlumniError } from './operation-state';
import { LoadingState, OperationNotice } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';

export function AccommodationFormDialog({
  eventId,
  reservationId,
  onClose,
}: {
  eventId: string;
  reservationId: string | null;
  onClose: () => void;
}) {
  const recordAccommodation = useRecordAlumniAccommodation(eventId);
  const [adjustment, setAdjustment] = useState('');
  const [basis, setBasis] = useState('');
  const [lastVars, setLastVars] = useState<{ reservationId: string; operational_adjustment: string; protected_basis?: string } | null>(null);

  const close = () => {
    setAdjustment('');
    setBasis('');
    recordAccommodation.reset();
    onClose();
  };
  const send = async (vars: { reservationId: string; operational_adjustment: string; protected_basis?: string }) => {
    setLastVars(vars);
    const saved = await recordAccommodation.run(vars);
    if (saved) close();
  };

  return (
    <Dialog open={!!reservationId} onClose={close} aria-labelledby="alumni-accommodation-title" fullWidth>
      <DialogTitle id="alumni-accommodation-title">Record an accommodation</DialogTitle>
      <DialogContent>
        {recordAccommodation.error && (
          <Box sx={{ mb: 2 }}>
            <OperationNotice
              error={recordAccommodation.error}
              onCheckStatus={lastVars ? () => void send(lastVars) : undefined}
            />
          </Box>
        )}
        <TextField
          label="Operational adjustment (required)"
          helperText={`Only what staff must do, for example "step-free access needed". ${adjustment.length}/200`}
          value={adjustment}
          onChange={(e) => setAdjustment(e.target.value)}
          required
          fullWidth
          inputProps={{ maxLength: 200 }}
          sx={{ mt: 1, mb: 2 }}
        />
        <TextField
          label="Protected basis (optional, restricted)"
          helperText={`Medical or dietary reason. Stored separately; ordinary staff never see it. ${basis.length}/2000`}
          value={basis}
          onChange={(e) => setBasis(e.target.value)}
          fullWidth
          multiline
          minRows={2}
          inputProps={{ maxLength: 2000 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={close} sx={TARGET_SX}>Close</Button>
        <Button
          variant="contained"
          disabled={!adjustment.trim() || recordAccommodation.isPending || !reservationId}
          onClick={() =>
            reservationId &&
            void send({
              reservationId,
              operational_adjustment: adjustment.trim(),
              ...(basis.trim() ? { protected_basis: basis.trim() } : {}),
            })
          }
          sx={TARGET_SX}
        >
          Save accommodation
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function RestrictedBasisDialog({
  eventId,
  reservationId,
  onClose,
}: {
  eventId: string;
  reservationId: string | null;
  onClose: () => void;
}) {
  const basis = useAlumniAccommodationBasis(eventId, reservationId);
  const items = basis.data?.items ?? [];
  return (
    <Dialog open={!!reservationId} onClose={onClose} aria-labelledby="alumni-basis-title" fullWidth>
      <DialogTitle id="alumni-basis-title">Restricted accommodation details</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          Only staff permitted to deliver this adjustment can see these details. Every read is recorded.
        </Alert>
        {basis.isLoading && <LoadingState label="Loading restricted details" />}
        {basis.error && <OperationNotice error={classifyAlumniError(basis.error)} onRetry={() => void basis.refetch()} />}
        {!basis.isLoading && !basis.error && items.length === 0 && (
          <Typography data-testid="alumni-basis-absent">Nothing to show.</Typography>
        )}
        {items.length > 0 && (
          <List aria-label="Restricted details">
            {items.map((row) => (
              <ListItem key={row.id} divider>{row.basis}</ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={TARGET_SX}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
