/** Keyset paging: the cursors walked so far, so the reader can step back. */
import { useState } from 'react';

export function useCursorPages() {
  const [cursors, setCursors] = useState<string[]>([]);
  return {
    after: cursors[cursors.length - 1],
    atStart: cursors.length === 0,
    next: (cursor: string) => setCursors((previous) => [...previous, cursor]),
    previous: () => setCursors((previous) => previous.slice(0, -1)),
    reset: () => setCursors([]),
  };
}
