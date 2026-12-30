/**
 * Disclosures tab (US-10.4). A professional requests a disclosure through the
 * dialog; it stays PENDING until a separately authorized decider approves or
 * rejects it. The decision form needs the authorize capability; a requester
 * gets the denied state. A rejected decision shows the stated policy reason
 * and no case content. The backend has no case disclosure list route, so the
 * tab lists the requests and decisions made in this session only.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { classifyCounselingError, newIntentId, counselingSaveText } from '@/lib/api/counseling-cases';
import { useDecideDisclosure } from '@/hooks/useCounselingCases';
import {
  CounselingDenied,
  CounselingEmpty,
  CounselingStatusChip,
  OfflineBanner,
} from '../CounselingStates';
import { TOUCH_TARGET, useOnlineStatus } from '../counseling-states.shared';
import DisclosureDialog from './DisclosureDialog';

interface SessionDisclosure {
  id: string;
  state: string;
  policyReason?: string;
}

const REASON_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

/**
 * Lawful bases of the active policy version. No read route exists for the
 * policy yet, so none are offered and the dialog cannot submit (deny by default).
 */
const ACTIVE_POLICY_BASES: readonly string[] = [];

export default function DisclosuresTab({ caseId }: { caseId: string }) {
  const online = useOnlineStatus();
  const decide = useDecideDisclosure(caseId);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const decisionIntent = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<SessionDisclosure[]>([]);
  const [disclosureId, setDisclosureId] = useState('');
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT'>('REJECT');
  const [policyReason, setPolicyReason] = useState('');

  if (!online) return <OfflineBanner />;
  const failure = decide.error ? classifyCounselingError(decide.error) : null;
  const ready = Boolean(disclosureId.trim()) && REASON_PATTERN.test(policyReason) && !decide.isPending;

  const upsert = (row: SessionDisclosure) =>
    setRows((current) => [row, ...current.filter((r) => r.id !== row.id)]);
  const editDecision = (apply: () => void) => {
    decisionIntent.current = null;
    apply();
  };

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onDecide = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    decisionIntent.current = decisionIntent.current ?? newIntentId();
    const reasonCode = policyReason;
    decide.mutate(
      {
        disclosureId: disclosureId.trim(),
        input: { decision, policy_reason_code: reasonCode },
        intentId: decisionIntent.current,
      },
      {
        onSuccess: (result) => {
          decisionIntent.current = null;
          upsert({ id: result.id, state: result.state, policyReason: reasonCode });
        },
      }
    );
  };

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Typography variant="h6" component="h2">
          Disclosure requests
        </Typography>
        <Button
          ref={triggerRef}
          variant="contained"
          onClick={() => setOpen(true)}
          sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}
        >
          Request a disclosure
        </Button>
        {rows.length === 0 ? (
          <CounselingEmpty message="No disclosure requests in this session." />
        ) : (
          <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label="Disclosures">
            {rows.map((row) => (
              <Stack component="li" key={row.id} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography>Disclosure {row.id.slice(0, 8)}</Typography>
                <CounselingStatusChip status={row.state} />
                {row.state === 'REJECTED' && row.policyReason ? (
                  <Typography sx={{ color: 'text.secondary' }}>Policy reason: {row.policyReason}</Typography>
                ) : null}
              </Stack>
            ))}
          </Stack>
        )}
      </Stack>
      <Divider />
      {failure?.kind === 'denied' && failure.code !== 'COUNSELING.SEPARATION_OF_DUTY.VIOLATED' ? (
        <CounselingDenied area="Disclosure decisions" />
      ) : (
        <Stack component="form" spacing={1.5} onSubmit={onDecide} aria-label="Decide a disclosure">
          <Typography variant="h6" component="h2">
            Decide a pending disclosure
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Only a separately authorized professional may decide. A decision is final.
          </Typography>
          <TextField
            label="Disclosure reference"
            value={disclosureId}
            onChange={(e) => editDecision(() => setDisclosureId(e.target.value))}
            required
          />
          <RadioGroup
            row
            value={decision}
            onChange={(e) => editDecision(() => setDecision(e.target.value as 'APPROVE' | 'REJECT'))}
            aria-label="Decision"
          >
            <FormControlLabel value="APPROVE" control={<Radio sx={TOUCH_TARGET} />} label="Approve" />
            <FormControlLabel value="REJECT" control={<Radio sx={TOUCH_TARGET} />} label="Reject" />
          </RadioGroup>
          <TextField
            label="Policy reason code"
            value={policyReason}
            onChange={(e) => editDecision(() => setPolicyReason(e.target.value.toLowerCase()))}
            error={policyReason.length > 0 && !REASON_PATTERN.test(policyReason)}
            helperText="Lower-case letters, digits and underscores, for example minimum_not_met."
            required
          />
          {failure ? (
            <Alert severity="error" role="alert">
              {failure.code === 'COUNSELING.DISCLOSURE.ALREADY_DECIDED'
                ? 'This disclosure was already decided. Nothing was changed.'
                : failure.code === 'COUNSELING.SEPARATION_OF_DUTY.VIOLATED'
                  ? 'You requested this disclosure, so you cannot decide it.'
                  : counselingSaveText(decide.error, 'The decision could not be recorded. Nothing was changed.')}
            </Alert>
          ) : null}
          <Button type="submit" variant="contained" disabled={!ready} sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}>
            Record decision
          </Button>
        </Stack>
      )}
      <DisclosureDialog
        caseId={caseId}
        open={open}
        lawfulBases={ACTIVE_POLICY_BASES}
        onClose={close}
        onRequested={(result) => upsert({ id: result.id, state: result.state })}
      />
    </Stack>
  );
}
