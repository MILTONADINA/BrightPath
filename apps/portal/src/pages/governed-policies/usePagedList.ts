import { useState } from 'react';
import { useAdmissionsRead } from '@/pages/admissions/components/useAdmissionsRead';

export interface PageOf<T> {
  rows: T[];
  next: string | null;
}

/**
 * One keyset page at a time, in component memory only. `load` null means the
 * query is not ready yet (for example no school or no filter chosen).
 */
export function usePagedList<T>(
  load: ((cursor?: string) => Promise<PageOf<T>>) | null,
  deps: readonly unknown[],
) {
  const scope = JSON.stringify(deps);
  const [position, setPosition] = useState<{ scope: string; cursor?: string }>({ scope });
  const cursor = position.scope === scope ? position.cursor : undefined;
  const read = useAdmissionsRead(load ? () => load(cursor) : null, [scope, cursor, load === null]);
  return {
    ...read,
    atStart: cursor === undefined,
    nextPage: () => setPosition({ scope, cursor: read.data?.next ?? undefined }),
    firstPage: () => setPosition({ scope }),
  };
}

export type PagedList<T> = ReturnType<typeof usePagedList<T>>;
