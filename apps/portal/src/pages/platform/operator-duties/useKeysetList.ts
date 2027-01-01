import { useCallback, useEffect, useState } from "react";
import { failureText, type Page } from "./operator-duties-api";

/** A keyset list, loaded one page at a time. `fetch` must be stable. */
export function useKeysetList<T>(fetch: (cursor: string | null) => Promise<Page<T>>) {
  const [rows, setRows] = useState<T[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(
    async (cursor: string | null) => {
      setBusy(true);
      setFailure(null);
      try {
        const page = await fetch(cursor);
        setRows((held) => (cursor ? [...held, ...page.data] : page.data));
        setNext(page.meta.hasMore ? page.meta.nextCursor : null);
      } catch (error) {
        setFailure(failureText(error));
      } finally {
        setBusy(false);
      }
    },
    [fetch],
  );

  useEffect(() => {
    void load(null);
  }, [load]);

  return {
    rows,
    busy,
    failure,
    hasMore: next !== null,
    more: () => load(next),
    reload: () => load(null),
  };
}
