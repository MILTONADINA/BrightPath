/** One write at a time; the same intent is reused until the server answers it. */
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { writeFailureText } from '@/lib/api/communication/school-lifecycle';

export function useSchoolWrite(queryKey: readonly unknown[]) {
  const cache = useQueryClient();
  const intent = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(write: (intentId: string) => Promise<void>, done: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    intent.current ??= crypto.randomUUID();
    try {
      await write(intent.current);
      intent.current = null;
      setMessage({ ok: true, text: done });
      await cache.invalidateQueries({ queryKey });
      return true;
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      // A refusal ends this intent; an unknown outcome keeps it for a safe retry.
      if (status && status < 500 && status !== 408) intent.current = null;
      setMessage({ ok: false, text: writeFailureText(error) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** A changed form is a new request. */
  const changed = () => {
    intent.current = null;
  };
  return { busy, message, run, changed };
}
