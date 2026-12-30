/**
 * Share one support action with one recipient (US-10.3). The recipient must
 * be a class teacher of the learner; the backend refuses anyone else. The
 * response carries no action text or case detail, only the share state, so
 * the screen shows the state and a withdraw control (used when consent is
 * revoked). Recipient selection is by principal id: no recipient directory
 * route exists for counseling (open question).
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  classifyCounselingError,
  newIntentId,
  type SupportActionShare,
  counselingSaveText,
} from '@/lib/api/counseling-cases';
import { useShareSupportAction, useWithdrawSupportShare } from '@/hooks/useCounselingCases';
import { CounselingDenied, CounselingStatusChip } from '../CounselingStates';
import { TOUCH_TARGET } from '../counseling-states.shared';

const ACTION_MAX = 280;
const CONSENT_MAX = 120;

export default function SupportShareSection({ caseId }: { caseId: string }) {
  const share = useShareSupportAction(caseId);
  const withdraw = useWithdrawSupportShare(caseId);
  const shareIntent = useRef<string | null>(null);
  const withdrawIntent = useRef<string | null>(null);
  const [action, setAction] = useState('');
  const [recipient, setRecipient] = useState('');
  const [consentRef, setConsentRef] = useState('');
  const [shared, setShared] = useState<SupportActionShare | null>(null);

  const shareFailure = share.error ? classifyCounselingError(share.error) : null;
  const withdrawFailure = withdraw.error ? classifyCounselingError(withdraw.error) : null;
  if (shareFailure?.kind === 'denied' && shareFailure.code !== 'COUNSELING.RECIPIENT.NOT_RELATED') {
    return <CounselingDenied area="Support plan sharing" />;
  }

  const ready = Boolean(action.trim() && recipient.trim() && consentRef.trim());
  const edit = (apply: () => void) => {
    shareIntent.current = null;
    apply();
  };

  const onShare = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    shareIntent.current = shareIntent.current ?? newIntentId();
    share.mutate(
      {
        input: {
          action: action.trim(),
          recipient_principal_id: recipient.trim(),
          consent_ref: consentRef.trim(),
        },
        intentId: shareIntent.current,
      },
      {
        onSuccess: (row) => {
          shareIntent.current = null;
          withdrawIntent.current = null;
          setShared(row);
          setAction('');
        },
      }
    );
  };

  const onWithdraw = () => {
    if (!shared) return;
    withdrawIntent.current = withdrawIntent.current ?? newIntentId();
    withdraw.mutate(
      { actionId: shared.id, intentId: withdrawIntent.current },
      { onSuccess: () => setShared({ ...shared, state: 'WITHDRAWN' }) }
    );
  };

  return (
    <Stack component="form" spacing={1.5} onSubmit={onShare} aria-label="Share a support action">
      <Typography variant="h6" component="h2">
        Share one action with a teacher
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        The teacher receives only this action. No notes, plan goals or case detail are shared.
      </Typography>
      <TextField
        label="Action for the teacher"
        value={action}
        onChange={(e) => edit(() => setAction(e.target.value.slice(0, ACTION_MAX)))}
        slotProps={{ htmlInput: { maxLength: ACTION_MAX } }}
        required
      />
      <TextField
        label="Teacher (principal id)"
        value={recipient}
        onChange={(e) => edit(() => setRecipient(e.target.value))}
        required
      />
      <TextField
        label="Consent reference"
        value={consentRef}
        onChange={(e) => edit(() => setConsentRef(e.target.value.slice(0, CONSENT_MAX)))}
        slotProps={{ htmlInput: { maxLength: CONSENT_MAX } }}
        required
      />
      {shareFailure ? (
        <Alert severity="error" role="alert">
          {shareFailure.code === 'COUNSELING.RECIPIENT.NOT_RELATED'
            ? 'This person is not a current class teacher of the learner. Nothing was shared.'
            : counselingSaveText(share.error, 'The action could not be shared. Nothing was shared; please try again.')}
        </Alert>
      ) : null}
      <Button
        type="submit"
        variant="contained"
        disabled={!ready || share.isPending}
        sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}
      >
        Share action
      </Button>
      {shared ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="status">
          <Typography>Share {shared.id.slice(0, 8)}:</Typography>
          <CounselingStatusChip status={shared.state} />
          {shared.state === 'SHARED' ? (
            <Button onClick={onWithdraw} disabled={withdraw.isPending} sx={TOUCH_TARGET}>
              Withdraw share
            </Button>
          ) : null}
        </Stack>
      ) : null}
      {withdrawFailure ? (
        <Alert severity="error" role="alert">
          {counselingSaveText(withdraw.error, 'The share could not be withdrawn. Please try again.')}
        </Alert>
      ) : null}
    </Stack>
  );
}
