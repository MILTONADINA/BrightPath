/**
 * Feature 24 SV-8: choose a type with a reason, then confirm. The pick is made
 * once; a retry of the same entries reuses the same intent.
 */
import { useRef, useState } from 'react';
import { useStepUp } from '@/components/web-session/useStepUp';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import {
  INSTITUTION_TYPES,
  INSTITUTION_TYPE_LABELS,
  type InstitutionType,
} from '@/pages/organization/institutions/institutionsApi';
import { newIntentId, refusalCode, saveFailureMessage } from '../lifecycle-screen-shared';
import { organizationRefusalMessage } from './organization-screen-shared';
import { pickSchoolType, type SchoolTypeRow } from './schoolInstitutionTypeApi';

const target = { minHeight: 48 };

const describeRefusal = (error: unknown) =>
  refusalCode(error) === 'INSTITUTION.VERSION.CONFLICT'
    ? 'This school already has a type. Close and reload the list.'
    : organizationRefusalMessage(error);

interface Props {
  school: SchoolTypeRow;
  online: boolean;
  onClose: () => void;
  onPicked: (type: InstitutionType) => void;
}

export default function SchoolInstitutionTypeDialog({ school, online, onClose, onPicked }: Props) {
  const [type, setType] = useState<InstitutionType | ''>('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const { requestStepUp } = useStepUp();
  const [error, setError] = useState<string | null>(null);

  // Other entries are another request, so they take another intent.
  const edited = () => {
    setIntentId(newIntentId());
    setError(null);
  };

  const save = async () => {
    if (!type || pending.current || !online) return;
    pending.current = true;
    const input = { organizationId: school.organization_id, institutionType: type, reason: reason.trim(), intentId };
    setSaving(true);
    setError(null);
    try {
      try {
        await pickSchoolType(input);
      } catch (failure) {
        // FR-009e: owner elevation lapses as NOT_GRANTED. Never loop on a revoked grant.
        if (refusalCode(failure) !== 'LIFECYCLE.OPERATION.NOT_GRANTED' || !isBffSessionMode()) throw failure;
        if (!(await requestStepUp('TENANT_LIFECYCLE'))) return;
        await pickSchoolType(input);
      }
      onPicked(type);
    } catch (failure) {
      setError(saveFailureMessage(failure, describeRefusal));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} aria-labelledby="school-type-title" fullWidth maxWidth="sm">
      <DialogTitle id="school-type-title">Institution type of {school.name}</DialogTitle>
      <DialogContent>
        {confirming && type ? (
          <DialogContentText>
            Set {school.name} to {INSTITUTION_TYPE_LABELS[type]}? It is set once and cannot be changed here.
          </DialogContentText>
        ) : (
          <>
            <TextField
              select
              fullWidth
              margin="dense"
              label="Institution type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as InstitutionType);
                edited();
              }}
            >
              {INSTITUTION_TYPES.map((value) => (
                <MenuItem key={value} value={value}>
                  {INSTITUTION_TYPE_LABELS[value]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              margin="dense"
              label="Reason"
              value={reason}
              inputProps={{ maxLength: 500 }}
              onChange={(e) => {
                setReason(e.target.value);
                edited();
              }}
            />
          </>
        )}
        {error && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button sx={target} disabled={saving} onClick={confirming ? () => setConfirming(false) : onClose}>
          {confirming ? 'Back' : 'Cancel'}
        </Button>
        {confirming ? (
          <Button sx={target} variant="contained" disabled={saving || !online} onClick={() => void save()}>
            Confirm
          </Button>
        ) : (
          <Button sx={target} variant="contained" disabled={!type || !reason.trim()} onClick={() => setConfirming(true)}>
            Continue
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
