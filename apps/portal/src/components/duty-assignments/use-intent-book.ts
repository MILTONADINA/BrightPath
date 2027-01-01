import { useRef } from 'react';
import { newCustodyIntent, type CustodyIntent } from '@/components/boarding/custody/custody-request';

/**
 * One intent for one content and school, kept until the server confirms it:
 * a second factor, a lost answer or an edit that is undone sends the same pair.
 */
export function useIntentBook() {
  const book = useRef(new Map<string, CustodyIntent>());
  return {
    intentFor(key: string): CustodyIntent {
      const held = book.current.get(key) ?? newCustodyIntent();
      book.current.set(key, held);
      return held;
    },
    done(key: string) {
      book.current.delete(key);
    },
  };
}
