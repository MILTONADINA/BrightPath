import { useRef } from 'react';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

/**
 * One workspace and action: one id for each content, kept through step-up, a
 * lost answer and an undone edit. Only a confirmed response clears it.
 */
export function useCatalogueIntent() {
  const slots = useRef(new Map<string, { id: string; pending?: Promise<void> }>());
  return (body: object, send: (id: string) => Promise<unknown>): Promise<void> => {
    const content = JSON.stringify(body);
    const intent = slots.current.get(content) ?? { id: newIntentId() };
    slots.current.set(content, intent);
    intent.pending ??= Promise.resolve().then(() => send(intent.id)).then(() => {
      slots.current.delete(content);
    }).finally(() => { delete intent.pending; });
    return intent.pending;
  };
}
