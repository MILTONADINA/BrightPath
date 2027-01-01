import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';
import { evidenceFailure } from './operator-evidence-form';

/** A server list; further pages are appended on request. */
export function useServerList<T>(path: string, params: Record<string, string>, version = 0) {
  const [items, setItems] = useState<T[]>();
  const [next, setNext] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const key = JSON.stringify(params);
  useEffect(() => setCursor(null), [path, key, version]);
  useEffect(() => {
    let current = true;
    setError('');
    if (!cursor) { setItems(undefined); setNext(null); }
    void backendApi.get<{ items: T[]; next_cursor?: string | null }>(path, {
      params: { ...JSON.parse(key), ...(cursor ? { cursor } : {}) },
    }).then(({ data }) => {
      if (!current) return;
      setItems(previous => cursor ? [...(previous ?? []), ...data.items] : data.items);
      setNext(data.next_cursor ?? null);
    }).catch(reason => { if (current) setError(evidenceFailure(reason)); });
    return () => { current = false; };
  }, [path, key, version, cursor]);
  const more = next ? <Button onClick={() => setCursor(next)}>Load more</Button> : null;
  return { items, error, more };
}
