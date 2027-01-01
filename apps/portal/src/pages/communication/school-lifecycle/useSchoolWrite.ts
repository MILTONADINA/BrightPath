/** One write at a time; the same intent is reused until the server answers it. */
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { writeFailureText } from '@/lib/api/communication/school-lifecycle';

export function useSchoolWrite(queryKey: readonly unknown[]) {
  const cache = useQueryClient();
  // One intent per content, kept until the server answers it: an undone edit, a
  // step-up or a lost answer sends the same id again.
  const intents = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(
    write: (intentId: string) => Promise<void>,
    done: string,
    content = ''
  ): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    const intent = intents.current.get(content) ?? crypto.randomUUID();
    intents.current.set(content, intent);
    try {
      await write(intent);
      intents.current.delete(content);
      setMessage({ ok: true, text: done });
      await cache.invalidateQueries({ queryKey });
      return true;
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      // A refusal ends this intent; an unknown outcome keeps it for a safe retry.
      if (status && status < 500 && status !== 408) intents.current.delete(content);
      setMessage({ ok: false, text: writeFailureText(error) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** A form that names no content is a new request once changed. */
  const changed = () => {
    intents.current.delete('');
  };
  return { busy, message, run, changed };
}
