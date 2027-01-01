/**
 * One intent id for one request content: a step-up, a lost answer, an undone
 * edit and a reopened dialog send the same id, so the server applies it once.
 * A confirmed write is forgotten, so the same values can be drafted again.
 */
import { useState } from 'react';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

export interface ContentIntents {
  intentFor: (content: object) => string;
  applied: (content: object) => void;
}

export function useContentIntents(): ContentIntents {
  const [intents] = useState(() => {
    const ids = new Map<string, string>();
    return {
      intentFor(content: object): string {
        const key = JSON.stringify(content);
        const id = ids.get(key) ?? newIntentId();
        ids.set(key, id);
        return id;
      },
      applied(content: object): void {
        ids.delete(JSON.stringify(content));
      },
    };
  });
  return intents;
}
