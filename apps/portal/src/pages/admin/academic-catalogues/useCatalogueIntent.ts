import { useRef } from 'react';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

/** One slot per school workspace and action. Only a confirmed response clears it. */
export function useCatalogueIntent() {
  const slot = useRef<{ content: string; id: string; pending?: Promise<void> }>();
  return (body: object, send: (id: string) => Promise<unknown>): Promise<void> => {
    const content = JSON.stringify(body);
    if (slot.current?.content !== content) slot.current = { content, id: newIntentId() };
    const intent = slot.current;
    intent.pending ??= Promise.resolve().then(() => send(intent.id)).then(() => {
      if (slot.current === intent) slot.current = undefined;
    }).finally(() => { delete intent.pending; });
    return intent.pending;
  };
}
