/**
 * One effectful button with its own stable intent id: retries after an
 * indeterminate failure reuse the same id, so the backend replays instead of
 * duplicating. A new id is minted only after success.
 */
import { useState } from 'react';
import { Button, type ButtonProps } from '@mui/material';
import type { TertiaryExamApiError } from '@/lib/api/tertiary-exams-results';
import { asExamError, useExamIntent } from './ExamScreenStates.helpers';

interface Props<T> extends Omit<ButtonProps, 'onClick' | 'onError'> {
  run: (intentId: string) => Promise<T>;
  onDone: (value: T) => void;
  onError: (error: TertiaryExamApiError) => void;
  busyLabel?: string;
}

export function ResultsIntentButton<T>({ run, onDone, onError, busyLabel, children, disabled, ...rest }: Props<T>) {
  const { intentId, renew } = useExamIntent();
  const [busy, setBusy] = useState(false);
  const click = async () => {
    setBusy(true);
    try {
      const value = await run(intentId);
      renew();
      onDone(value);
    } catch (e) {
      onError(asExamError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      {...rest}
      disabled={disabled || busy}
      onClick={() => { void click(); }}
    >
      {busy ? (busyLabel ?? 'Working…') : children}
    </Button>
  );
}
