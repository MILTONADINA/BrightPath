/**
 * Records a separately approved exam-sitting restriction with notice, and
 * records an appeal against one (US-87.8). The scope is fixed to the exam
 * sitting only, the least-impact lawful scope.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { appealRestriction, recordRestriction } from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';

export function RecordRestrictionForm({
  registrationId,
  invalidateKey,
}: {
  registrationId: string;
  invalidateKey: readonly unknown[];
}) {
  const online = useOnline();
  const [notice, setNotice] = useState('');
  const [approval, setApproval] = useState('');
  const save = useIntentMutation(
    (_: void, intentId: string) =>
      recordRestriction(registrationId, { notice_text: notice.trim(), approval_ref: approval.trim() }, intentId),
    [invalidateKey as unknown[]],
  );
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2" component="h3">
        Record a separately approved restriction (exam sitting only)
      </Typography>
      <TextField
        size="small"
        label="Approval reference"
        value={approval}
        onChange={(e) => {
          save.startNewIntent();
          setApproval(e.target.value);
        }}
        inputProps={{ maxLength: 120 }}
        helperText="The reference of the separate service-restriction approval"
      />
      <TextField
        size="small"
        label="Notice given to the candidate"
        value={notice}
        onChange={(e) => {
          save.startNewIntent();
          setNotice(e.target.value);
        }}
        multiline
        minRows={2}
        inputProps={{ maxLength: 500 }}
      />
      <Button
        variant="outlined"
        sx={{ alignSelf: 'flex-start' }}
        disabled={!online || !notice.trim() || !approval.trim() || save.isPending}
        onClick={() => save.mutate()}
      >
        {save.isPending ? 'Saving...' : 'Record restriction'}
      </Button>
      {save.isSuccess ? <Typography role="status">Restriction recorded with notice.</Typography> : null}
      {save.error ? <ErrorPanel error={save.error} context="restriction" /> : null}
    </Stack>
  );
}

export function AppealRestrictionForm({
  restrictionId,
  invalidateKey,
}: {
  restrictionId: string;
  invalidateKey: readonly unknown[];
}) {
  const online = useOnline();
  const [reason, setReason] = useState('');
  const appeal = useIntentMutation(
    (_: void, intentId: string) => appealRestriction(restrictionId, reason.trim(), intentId),
    [invalidateKey as unknown[]],
  );
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }} sx={{ mt: 1 }}>
      <TextField
        size="small"
        label="Grounds of appeal"
        value={reason}
        onChange={(e) => {
          appeal.startNewIntent();
          setReason(e.target.value);
        }}
        inputProps={{ maxLength: 500 }}
        sx={{ flex: 1 }}
      />
      <Button
        size="small"
        variant="outlined"
        disabled={!online || !reason.trim() || appeal.isPending}
        onClick={() => appeal.mutate()}
      >
        {appeal.isPending ? 'Saving...' : 'Record appeal'}
      </Button>
      {appeal.error ? <ErrorPanel error={appeal.error} context="appeal" /> : null}
    </Stack>
  );
}
