/**
 * Loads the bounded day view and, when a school is named, the capture
 * capabilities read that decides whether manual entry is offered. Connected
 * only: nothing is cached or stored on the device.
 */
import { useCallback, useRef, useState } from 'react';
import {
  getWorkLeaveCaptureCapabilities,
  getWorkLeaveDays,
  manualEntryAvailable,
  type WorkLeaveDaysQuery,
  type WorkLeaveDaysView,
} from '@/lib/api/work-leave/time';
import { classifyTimeError, isTimeDenied, type TimeError } from './timeCopy';

export type TimeDaysState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; view: WorkLeaveDaysView }
  | { status: 'error'; error: TimeError }
  | { status: 'denied'; error: TimeError };

export interface TimeDaysRequest extends WorkLeaveDaysQuery {
  organization_id: string | null;
}

export function useTimeDays() {
  const [state, setState] = useState<TimeDaysState>({ status: 'idle' });
  const [manualAvailable, setManualAvailable] = useState(false);
  const last = useRef<TimeDaysRequest | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (request: TimeDaysRequest) => {
    last.current = request;
    const mine = ++seq.current;
    setState({ status: 'loading' });
    const capabilities = request.organization_id
      ? getWorkLeaveCaptureCapabilities(request.organization_id).catch(() => null)
      : Promise.resolve(null);
    try {
      const [view, caps] = await Promise.all([getWorkLeaveDays(request), capabilities]);
      if (mine !== seq.current) return;
      // A failed or denied capabilities read keeps manual entry hidden (deny by default).
      setManualAvailable(manualEntryAvailable(caps));
      setState({ status: 'ready', view });
    } catch (err) {
      if (mine !== seq.current) return;
      const error = classifyTimeError(err);
      setManualAvailable(false);
      setState(isTimeDenied(error.kind) ? { status: 'denied', error } : { status: 'error', error });
    }
  }, []);

  const reload = useCallback(async () => {
    if (last.current) await load(last.current);
  }, [load]);

  /** A refused manual write hides the action until the next successful read. */
  const revokeManual = useCallback(() => setManualAvailable(false), []);

  return { state, manualAvailable, load, reload, revokeManual };
}
