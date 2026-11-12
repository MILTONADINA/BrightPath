/**
 * Feature 15 durable upload flow (US-15.3): hash -> reserve -> transfer ->
 * confirm into quarantine. One reacquire is attempted when the transfer fails,
 * so an expired capability is replaced by a FRESH one under current authority
 * (FR-007) instead of being retried or stored.
 *
 * The capability lives only in local variables of `run`; it is never placed in
 * React state, a ref, storage, the service worker or a log.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  confirmDurableUpload,
  reacquireDurableUpload,
  reserveDurableUpload,
  sha256Hex,
  transferDurableUploadBytes,
} from './durableFileUploadApi';
import {
  applyConclusiveOutcome,
  INITIAL_DURABLE_UPLOAD_STATE,
  stateFromError,
  type DurableUploadState,
} from './durableUploadState';

export interface DurableUploadTarget {
  purpose: string;
  scopeRef: string;
}

export interface DurableUploadConclusiveOutcome {
  fileId: string;
  outcome: 'USABLE' | 'REJECTED' | 'EXPIRED';
}

function newIntentId(): string {
  return crypto.randomUUID();
}

export function useDurableFileUpload(
  target: DurableUploadTarget,
  conclusive: DurableUploadConclusiveOutcome | null,
  onQuarantined?: (fileId: string) => void,
) {
  const [state, setState] = useState<DurableUploadState>(INITIAL_DURABLE_UPLOAD_STATE);
  const lastFile = useRef<File | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (conclusive) {
      setState((s) => applyConclusiveOutcome(s, conclusive.fileId, conclusive.outcome));
    }
  }, [conclusive]);

  const update = useCallback((next: (s: DurableUploadState) => DurableUploadState) => {
    if (mounted.current) setState(next);
  }, []);

  const run = useCallback(
    async (file: File) => {
      lastFile.current = file;
      const contentType = file.type || 'application/octet-stream';
      const intentId = newIntentId();
      let current: DurableUploadState = {
        ...INITIAL_DURABLE_UPLOAD_STATE,
        fileName: file.name,
      };
      try {
        const checksum = await sha256Hex(file);
        const reservation = await reserveDurableUpload({
          purpose: target.purpose,
          scope_ref: target.scopeRef,
          expected_bytes: file.size,
          content_type: contentType,
          checksum,
          intent_id: intentId,
        });
        const ref = reservation.reservation_ref;
        current = { ...current, phase: 'reserved', reservationRef: ref };
        update(() => current);

        current = { ...current, phase: 'uploading' };
        update(() => current);
        try {
          await transferDurableUploadBytes(reservation.capability, file, contentType);
        } catch {
          // FR-007: never retry the old capability; reconcile the opaque ref
          // and obtain a fresh one (or a typed denial) under current authority.
          const fresh = await reacquireDurableUpload(ref, 0, newIntentId());
          await transferDurableUploadBytes(fresh.capability, file, contentType);
        }

        const confirmed = await confirmDurableUpload(ref, file.size, checksum, intentId);
        current = { ...current, phase: 'checking', fileId: confirmed.file_id };
        update(() => current);
        onQuarantined?.(confirmed.file_id);
      } catch (error) {
        update(() => stateFromError(current, error));
      }
    },
    [target.purpose, target.scopeRef, update, onQuarantined],
  );

  const retry = useCallback(() => {
    if (lastFile.current) void run(lastFile.current);
  }, [run]);

  const reset = useCallback(() => {
    lastFile.current = null;
    setState(INITIAL_DURABLE_UPLOAD_STATE);
  }, []);

  return { state, start: run, retry, reset };
}
