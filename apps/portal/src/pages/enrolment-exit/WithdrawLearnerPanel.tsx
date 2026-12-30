/**
 * Withdraw learner (feature 14, US-14.5 / FR-010: BP-PROGRESSION-WITHDRAW-001).
 *
 * Reads the recorded exit first (GET /enrollments/:id/exit): when one exists the
 * result is shown and nothing can be sent twice. Otherwise the form collects a
 * school civil date, the reason code and an optional reason, and a confirmed
 * POST carries one intent id as both `Idempotency-Key` and `intent_id`. A lost
 * response keeps the same intent id so a retry resolves the same withdrawal.
 * Online only: nothing is queued or replayed from the device.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { useNetworkStatus } from '@/hooks/useOffline';
import { getEnrolmentExit, withdrawEnrolment, type EnrolmentExitView } from '@/lib/api/enrolment-exit';
import { civilDateLabel, isValidTimeZone } from '@/lib/domain-persistence/civil-date';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import { EnrolmentExitResult } from './EnrolmentExitResult';
import { WithdrawConfirmDialog } from './WithdrawConfirmDialog';
import { WithdrawLearnerForm, type WithdrawFormValues } from './WithdrawLearnerForm';
import { WITHDRAW_COPY as COPY, classifyWithdrawFailure, type WithdrawFailure } from './withdraw-copy';
import { effectiveInstantFor, isAllowedEffectiveDate, schoolToday } from './withdraw-effective';

export interface WithdrawLearnerPanelProps {
  enrolmentId: string;
  /** IANA zone of the learner's school calendar; null while unknown (withdrawal stays disabled). */
  schoolTimeZone: string | null;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; exit: EnrolmentExitView | null }
  | { status: 'failed'; failure: WithdrawFailure };

const BLOCKING: readonly WithdrawFailure['kind'][] = ['denied', 'session', 'unavailable'];

export function WithdrawLearnerPanel({ enrolmentId, schoolTimeZone }: WithdrawLearnerPanelProps) {
  const { isOnline } = useNetworkStatus();
  const zone = isValidTimeZone(schoolTimeZone) ? schoolTimeZone : null;
  const today = schoolToday(zone);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [values, setValues] = useState<WithdrawFormValues>({
    effectiveDate: today ?? '',
    reasonCode: 'VOLUNTARY',
    reasonText: '',
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<WithdrawFailure | null>(null);
  const markSaved = useUnsavedDraft(values, busy || failure?.kind === 'unconfirmed');
  const intent = useRef<IntentSlot | null>(null);
  const failureRef = useRef<HTMLDivElement | null>(null);

  const readExit = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', exit: await getEnrolmentExit(enrolmentId) });
    } catch (error) {
      setLoad({ status: 'failed', failure: classifyWithdrawFailure(error) });
    }
  }, [enrolmentId]);

  useEffect(() => {
    void readExit();
  }, [readExit]);

  useEffect(() => {
    if (failure) failureRef.current?.focus();
  }, [failure]);

  if (load.status === 'loading') {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 2, alignItems: 'center', py: 4 }}>
        <CircularProgress size={24} aria-hidden />
        <Typography>{COPY.loading}</Typography>
      </Box>
    );
  }

  if (load.status === 'failed') {
    const blocking = BLOCKING.includes(load.failure.kind);
    return (
      <Alert
        severity={load.failure.kind === 'denied' ? 'warning' : 'error'}
        icon={load.failure.kind === 'denied' ? <BlockOutlinedIcon /> : <ErrorOutlineIcon />}
        action={
          blocking ? undefined : (
            <Button onClick={() => void readExit()} sx={{ minHeight: 48 }}>
              {COPY.retryLoad}
            </Button>
          )
        }
      >
        {load.failure.kind === 'error' || load.failure.kind === 'unconfirmed'
          ? COPY.loadFailed
          : load.failure.message}
      </Alert>
    );
  }

  if (load.exit) return <EnrolmentExitResult exit={load.exit} schoolTimeZone={zone} />;

  if (zone === null || today === null) {
    return (
      <Alert severity="warning" icon={<ErrorOutlineIcon />}>
        {COPY.timeZoneUnavailable}
      </Alert>
    );
  }

  const schoolZone: string = zone;
  const maxDate: string = today;
  const dateError = values.effectiveDate !== '' && !isAllowedEffectiveDate(values.effectiveDate, schoolZone);

  const submit = async () => {
    const effectiveAt = effectiveInstantFor(values.effectiveDate, schoolZone);
    if (effectiveAt === null) return;
    if (!isOnline) {
      setFailure({ kind: 'unconfirmed', message: COPY.offline, code: null });
      setConfirmOpen(false);
      return;
    }
    const reasonText = values.reasonText.trim();
    intent.current = intentFor(
      intent.current,
      JSON.stringify([enrolmentId, effectiveAt, values.reasonCode, reasonText])
    );
    setBusy(true);
    setFailure(null);
    try {
      const exit = await withdrawEnrolment(enrolmentId, {
        effective_at: effectiveAt,
        reason_code: values.reasonCode,
        reason_text: reasonText || undefined,
        intent_id: intent.current.intentId,
      });
      setConfirmOpen(false);
      setLoad({ status: 'ready', exit });
      markSaved(values);
      // The result view is the server's recorded exit; refresh it from the read route.
      void getEnrolmentExit(enrolmentId)
        .then((recorded) => {
          if (recorded) setLoad({ status: 'ready', exit: recorded });
        })
        .catch(() => undefined);
    } catch (error) {
      const classified = classifyWithdrawFailure(error);
      setFailure(!isOnline && classified.kind === 'unconfirmed' ? { ...classified, message: COPY.offline } : classified);
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const blocked = failure !== null && BLOCKING.includes(failure.kind);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {!isOnline && (
        <Alert severity="warning" icon={<CloudOffOutlinedIcon />} role="status">
          {COPY.onlineRequired}
        </Alert>
      )}
      {failure && (
        <Alert
          ref={failureRef}
          tabIndex={-1}
          severity={failure.kind === 'denied' ? 'warning' : 'error'}
          icon={failure.kind === 'denied' ? <BlockOutlinedIcon /> : <ErrorOutlineIcon />}
          role="alert"
        >
          {failure.message}
        </Alert>
      )}
      {!blocked && (
        <WithdrawLearnerForm
          values={values}
          schoolTimeZone={schoolZone}
          maxDate={maxDate}
          dateError={dateError}
          disabled={busy || !isOnline}
          onChange={setValues}
          onSubmit={() => setConfirmOpen(true)}
        />
      )}
      <WithdrawConfirmDialog
        open={confirmOpen}
        dateLabel={values.effectiveDate && !dateError ? civilDateLabel(values.effectiveDate) : ''}
        busy={busy}
        onConfirm={() => void submit()}
        onCancel={() => setConfirmOpen(false)}
      />
    </Box>
  );
}
