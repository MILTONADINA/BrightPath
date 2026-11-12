import { useState } from 'react';

/**
 * Keyset paging state for a recruitment list: the cursor of the current page
 * and the cursors of earlier pages, so Previous needs no offset arithmetic.
 */
export function useCursorStack() {
  const [stack, setStack] = useState<string[]>([]);
  const after = stack.length ? stack[stack.length - 1] : undefined;
  return {
    after,
    pageNumber: stack.length + 1,
    next: (cursor: string | null) => {
      if (cursor) setStack((prev) => [...prev, cursor]);
    },
    previous: () => setStack((prev) => prev.slice(0, -1)),
    reset: () => setStack([]),
  };
}
