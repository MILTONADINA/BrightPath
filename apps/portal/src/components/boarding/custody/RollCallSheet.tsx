/**
 * One open roll call (US-06.4, FR-004). The base version and its statuses are
 * pinned when the roster is first read, so a background refetch never rebases
 * the user's marks silently: a submission based on an older version is
 * refused by the server as STALE_ROSTER and shown as a conflict.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useRollCall, useSubmitRollCall } from '@/hooks/useBoarding/use-roll-call';
import { usePlacedLearnerNames } from '@/hooks/useBoarding/use-occupancy';
import type { RollCallStatus, RollCallView } from '@/lib/api/boarding/roll-calls';
import { msg, shortRef } from './custody-messages';
import { classifyCustodyError, codeIs } from './custody-request';
import { useAttemptIntent } from './use-attempt-intent';
import {
  CustodyDenied,
  CustodyEmpty,
  CustodyLoading,
  CustodyReadFailure,
  CustodyUnavailable,
  NotConfirmedAlert,
} from './CustodyStates';
import { RollCallRoster } from './RollCallRoster';
import { RollCallConflictView } from './RollCallConflictView';

const MAX_ENTRIES = 200;

interface Base {
  version: number;
  statuses: Map<string, RollCallStatus>;
}

type Outcome =
  | 'idle'
  | 'saved'
  | 'stale'
  | 'not_confirmed'
  | 'denied'
  | 'unavailable'
  | 'not_on_roster'
  | 'refused';

function baseOf(view: RollCallView): Base {
  return {
    version: view.roll_call.version,
    statuses: new Map(view.entries.map((entry) => [entry.learner_id, entry.status])),
  };
}

export function RollCallSheet({ rollCallId, online }: { rollCallId: string; online: boolean }) {
  const roll = useRollCall(rollCallId);
  const submit = useSubmitRollCall();
  const names = usePlacedLearnerNames();
  const attempt = useAttemptIntent();
  const [base, setBase] = useState<Base | null>(null);
  const [marks, setMarks] = useState<Map<string, RollCallStatus>>(new Map());
  const [outcome, setOutcome] = useState<Outcome>('idle');
  const [savedVersion, setSavedVersion] = useState<number | null>(null);

  useEffect(() => {
    if (roll.data && base === null) setBase(baseOf(roll.data));
  }, [roll.data, base]);

  if (roll.isLoading || (roll.data && !base)) return <CustodyLoading />;
  if (roll.error && !roll.data) {
    return <CustodyReadFailure error={roll.error} onRetry={() => void roll.refetch()} />;
  }
  if (!roll.data || !base) return <CustodyEmpty text={msg('rollCall.empty')} />;
  const view = roll.data;
  if (view.entries.length === 0) return <CustodyEmpty text={msg('rollCall.empty')} />;

  const labelOf = (learnerId: string) =>
    names.data?.get(learnerId) ?? msg('learner.reference', { ref: shortRef(learnerId) });
  const statusOf = (learnerId: string): RollCallStatus =>
    marks.get(learnerId) ?? base.statuses.get(learnerId) ?? 'UNMARKED';
  const changes = [...marks.entries()]
    .filter(([learnerId, status]) => (base.statuses.get(learnerId) ?? 'UNMARKED') !== status)
    .map(([learner_id, status]) => ({ learner_id, status }));

  const send = () => {
    if (!online || submit.isPending || changes.length === 0 || changes.length > MAX_ENTRIES) return;
    const input = { base_version: base.version, entries: changes };
    const intent = attempt.intentFor(JSON.stringify(input));
    setOutcome('idle');
    submit.mutate(
      { rollCallId, input, intent },
      {
        onSuccess: (result) => {
          attempt.clear();
          const statuses = new Map(base.statuses);
          for (const change of changes) statuses.set(change.learner_id, change.status);
          setBase({ version: result.version, statuses });
          setMarks(new Map());
          setSavedVersion(result.version);
          setOutcome('saved');
        },
        onError: (error) => {
          const { kind, code } = classifyCustodyError(error);
          if (kind === 'not_confirmed') return setOutcome('not_confirmed');
          attempt.clear();
          if (codeIs(code, 'STALE_ROSTER')) setOutcome('stale');
          else if (codeIs(code, 'LEARNER_NOT_ON_ROSTER')) setOutcome('not_on_roster');
          else if (kind === 'denied' || kind === 'unavailable') setOutcome(kind);
          else setOutcome('refused');
        },
      },
    );
  };

  const rebaseOnCurrent = (keepMine: boolean) => {
    setBase(baseOf(view));
    if (!keepMine) setMarks(new Map());
    setOutcome('idle');
  };

  if (outcome === 'stale') {
    return (
      <RollCallConflictView
        currentVersion={view.roll_call.version}
        currentEntries={view.entries}
        myBaseVersion={base.version}
        myMarks={marks}
        kept={view.conflicting_submissions}
        labelOf={labelOf}
        disabled={!online || submit.isPending || roll.isFetching}
        onUseCurrent={() => rebaseOnCurrent(false)}
        onResubmit={() => rebaseOnCurrent(true)}
      />
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {view.roll_call.roll_date} · {msg('rollCall.version', { version: base.version })}
      </Typography>
      <RollCallRoster
        lines={view.entries.map((entry) => ({
          learnerId: entry.learner_id,
          label: labelOf(entry.learner_id),
          status: statusOf(entry.learner_id),
        }))}
        disabled={!online || submit.isPending}
        onMark={(learnerId, status) => {
          setOutcome('idle');
          setMarks((current) => new Map(current).set(learnerId, status));
        }}
      />
      <div aria-live="polite">
        {outcome === 'saved' && savedVersion !== null ? (
          <Alert severity="success">{msg('rollCall.saved', { version: savedVersion })}</Alert>
        ) : null}
        {outcome === 'not_confirmed' ? (
          <NotConfirmedAlert onRetry={send} disabled={!online || submit.isPending} />
        ) : null}
        {outcome === 'denied' ? <CustodyDenied /> : null}
        {outcome === 'unavailable' ? <CustodyUnavailable /> : null}
        {outcome === 'not_on_roster' ? <Alert severity="error" role="alert">{msg('rollCall.notOnRoster')}</Alert> : null}
        {outcome === 'refused' ? <Alert severity="error" role="alert">{msg('state.refused')}</Alert> : null}
        {changes.length === 0 ? (
          <Typography variant="body2" color="text.secondary">{msg('rollCall.nothingChanged')}</Typography>
        ) : null}
        {changes.length > MAX_ENTRIES ? (
          <Alert severity="warning">{msg('rollCall.tooMany')}</Alert>
        ) : null}
      </div>
      <Button
        variant="contained"
        onClick={send}
        disabled={!online || submit.isPending || changes.length === 0 || changes.length > MAX_ENTRIES}
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
      >
        {msg('rollCall.submit')}
      </Button>
    </Stack>
  );
}
