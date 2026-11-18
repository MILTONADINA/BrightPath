/**
 * US-38.1 (BP-TRANSPORT-VEHICLE-001, FR-013/FR-014): safety-evidence entry and
 * records-status display for one vehicle.
 *
 * The status is the server label verbatim ("records complete" / "records
 * incomplete"); the portal never says a vehicle is safe or fit. Which evidence
 * kinds are mandatory is school policy (LB-07): the server computes the
 * blockers, the portal only lists them.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import {
  classifyTransportFailure,
  EVIDENCE_KIND_PATTERN,
  fetchVehicleRecords,
  recordVehicleEvidence,
  type VehicleBlocker,
} from '@/lib/api/transport/custody-records';
import { TransportManualProcedureNotice } from './TransportManualProcedureNotice';

const BLOCKER_TEXT: Record<string, string> = {
  capacity_invalid: 'Capacity is not a valid number of seats',
  policy_unconfigured: 'The school has not configured its required vehicle records',
  capacity_stale: 'Capacity record is out of date',
  evidence_missing: 'Required record missing',
  evidence_expired: 'Required record expired',
};

export function describeVehicleBlocker(blocker: VehicleBlocker): string {
  const base = BLOCKER_TEXT[blocker.code] ?? 'Record not current';
  return blocker.kind ? `${base}: ${blocker.kind}` : base;
}

export interface VehicleSafetyRecordsDialogProps {
  vehicleId: string;
  registration: string;
  open: boolean;
  onClose: () => void;
}

export function VehicleSafetyRecordsDialog({ vehicleId, registration, open, onClose }: VehicleSafetyRecordsDialogProps) {
  const queryClient = useQueryClient();
  const queryKey = ['transport', 'vehicle-records', vehicleId];
  const records = useQuery({ queryKey, queryFn: () => fetchVehicleRecords(vehicleId), enabled: open });
  const [kind, setKind] = useState('');
  const [reference, setReference] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  // One intent per submission: minted when the form changes, reused on retry.
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const resetIntent = () => setIntentId(crypto.randomUUID());

  const save = useMutation({
    mutationFn: () =>
      recordVehicleEvidence(
        vehicleId,
        [{ kind, reference: reference.trim(), ...(expiresAt ? { expires_at: expiresAt } : {}) }],
        intentId,
      ),
    onSuccess: async () => {
      setKind('');
      setReference('');
      setExpiresAt('');
      resetIntent();
      await queryClient.invalidateQueries({ queryKey });
    },
  });

  const kindValid = EVIDENCE_KIND_PATTERN.test(kind);
  const canSave = kindValid && reference.trim().length > 0 && reference.length <= 255 && !save.isPending;
  const saveFailure = save.error ? classifyTransportFailure(save.error) : null;
  const readFailure = records.error ? classifyTransportFailure(records.error) : null;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="vehicle-records-title">
      <DialogTitle id="vehicle-records-title">Vehicle records: {registration}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {records.isLoading && <CircularProgress aria-label="Loading vehicle records" />}
          {readFailure && <TransportManualProcedureNotice />}
          {records.data && (
            <Box data-testid="vehicle-records-status">
              <Chip
                icon={records.data.status === 'records_complete' ? <CheckCircleOutlineIcon /> : <ReportProblemOutlinedIcon />}
                color={records.data.status === 'records_complete' ? 'success' : 'warning'}
                label={records.data.label}
              />
              {!records.data.assignable && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  No new learner can be assigned to this vehicle until its records are complete.
                </Typography>
              )}
              {records.data.blockers.length > 0 && (
                <List dense aria-label="Records not current">
                  {records.data.blockers.map((b) => (
                    <ListItem key={`${b.code}:${b.kind ?? ''}`}>
                      <ListItemText primary={describeVehicleBlocker(b)} />
                    </ListItem>
                  ))}
                </List>
              )}
              <Typography variant="caption" color="text.secondary">
                These are records only. Physical vehicle checks remain the school's responsibility.
              </Typography>
            </Box>
          )}
          <Typography variant="subtitle2" component="h3">Add a record</Typography>
          <TextField
            label="Record kind"
            helperText="Lower-case, e.g. insurance, inspection, service, capacity"
            value={kind}
            error={kind.length > 0 && !kindValid}
            onChange={(e) => { setKind(e.target.value.trim()); resetIntent(); }}
            inputProps={{ maxLength: 40 }}
          />
          <TextField
            label="Reference"
            helperText="Policy number or certificate id"
            value={reference}
            onChange={(e) => { setReference(e.target.value); resetIntent(); }}
            inputProps={{ maxLength: 255 }}
          />
          <TextField
            label="Expires on"
            type="date"
            value={expiresAt}
            onChange={(e) => { setExpiresAt(e.target.value); resetIntent(); }}
            InputLabelProps={{ shrink: true }}
          />
          {saveFailure?.kind === 'refused' && <Alert severity="error">The record was not saved ({saveFailure.code}).</Alert>}
          {saveFailure?.kind === 'unconfirmed' && <TransportManualProcedureNotice detail="The record may not have been saved. Retry to confirm." />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={() => save.mutate()} disabled={!canSave}>
          {save.isPending ? 'Saving…' : 'Save record'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default VehicleSafetyRecordsDialog;
