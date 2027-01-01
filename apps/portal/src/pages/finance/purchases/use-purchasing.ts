import { useEffect, useRef, useState } from 'react';
import { classifyCollectionFailure } from '../collection/collection-online-only';
import { readPage, sendAct } from './purchase-wire';

export function usePurchasingWrite<T extends object>(afterSave: (input: T) => void) {
  // One content, one intent, until the server records it: a refusal, a step-up or
  // an edit that is undone sends the same intent again.
  const intents = useRef(new Map<string, string>());
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [retry, setRetry] = useState<{ path: string; input: T; intent: string }>();
  async function save(path: string, input: T, resent?: string) {
    const content = JSON.stringify([path, input]);
    const intent = resent ?? intents.current.get(content) ?? crypto.randomUUID();
    if (sending.current || (retry && retry.intent !== intent)) return;
    intents.current.set(content, intent);
    sending.current = true;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await sendAct(path, input, intent);
      intents.current.delete(content);
      setSaved(true);
      setRetry(undefined);
      afterSave(input);
    } catch (cause) {
      const failure = classifyCollectionFailure(cause, { mutation: true });
      setRetry(failure.kind === 'indeterminate' || (retry && failure.kind === 'offline') ? { path, input, intent } : undefined);
      setError(failure.code === 'APPROVER_NOT_NAMED_YET'
        ? 'Ask the school administrator to invite and name another approver in School access grants.' : failure.message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return { save, busy, saved, error, locked: busy || !!retry,
    retry: retry && (() => void save(retry.path, retry.input, retry.intent)) };
}

export function usePurchasingPage<T>(path: string, cursor?: string, supplierCursor?: string, policyCursor?: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let current = true;
    setData(undefined);
    setError('');
    readPage<T>(path, { cursor, supplierCursor, policyCursor }).then(page => {
      if (current) setData(page);
    }, cause => {
      const failure = classifyCollectionFailure(cause, { mutation: false });
      if (current) setError(failure.kind === 'disabled' ? "This is not available in your school's release."
        : ['denied', 'offline'].includes(failure.kind) ? failure.message : 'Could not load. Try again.');
    });
    return () => { current = false; };
  }, [path, cursor, supplierCursor, policyCursor, reload]);
  return { data, error, refresh: () => setReload(n => n + 1) };
}

export function useCursor() {
  const [trail, setTrail] = useState<string[]>([]);
  return { value: trail[trail.length - 1], reset: () => setTrail([]),
    previous: () => setTrail(old => old.slice(0, -1)),
    next: (cursor: string | null) => { if (cursor) setTrail(old => [...old, cursor]); } };
}
