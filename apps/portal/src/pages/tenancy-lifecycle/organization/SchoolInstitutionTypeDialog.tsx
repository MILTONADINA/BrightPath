/**
 * Feature 24 SV-8: choose a type with a reason, then confirm. The pick is made
 * once; one school and one content keep one intent until the pick succeeds.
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
import { intentFor } from '@/pages/organization/institutions/intents';
import { refusalCode, saveFailureMessage } from '../lifecycle-screen-shared';
import { organizationRefusalMessage } from './organization-screen-shared';
import { pickSchoolType, type SchoolTypeChoice, type SchoolTypeRow } from './schoolInstitutionTypeApi';

const target = { minHeight: 48 };

const describeRefusal = (error: unknown) =>
  refusalCode(error) === 'INSTITUTION.VERSION.CONFLICT'
    ? 'This school already has a type. Close and reload the list.'
    : organizationRefusalMessage(error);

interface Props {
  school: SchoolTypeRow;
  choices: SchoolTypeChoice[];
  online: boolean;
  onClose: () => void;
  onPicked: (name: string) => void;
}

export default function SchoolInstitutionTypeDialog({ school, choices, online, onClose, onPicked }: Props) {
  const [code, setCode] = useState('');
  const type = choices.find((choice) => choice.code === code);
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const { requestStepUp } = useStepUp();
  const [error, setError] = useState<string | null>(null);

  const edited = () => setError(null);

  const save = async () => {
    if (!type || pending.current || !online) return;
    pending.current = true;
    const content = { institutionType: type.code, reason: reason.trim() };
    const { intent, settle } = intentFor('school.type.pick', school.organization_id, content);
    const input = { organizationId: school.organization_id, ...content, intentId: intent.intent_id };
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
      settle();
      onPicked(type.name);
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
            Set {school.name} to {type.name}? It takes effect when another person publishes it.
          </DialogContentText>
        ) : (
          <>
            <TextField
              select
              fullWidth
              margin="dense"
              label="Institution type"
              value={type?.code ?? ''}
              onChange={(e) => {
                setCode(e.target.value);
                edited();
              }}
            >
              {choices.map(({ code, name }) => (
                <MenuItem key={code} value={code}>
                  {name}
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
