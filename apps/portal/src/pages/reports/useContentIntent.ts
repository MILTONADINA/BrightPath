import { useRef } from 'react';

/**
 * J203: one intent id for one content, kept until the server took it. A lost
 * answer or an edit that was undone sends the same id again; other content gets
 * a new one; `taken` lets the same content be a new act later.
 */
export function useContentIntent() {
  const ids = useRef(new Map<string, string>());
  return {
    intentFor(content: unknown) {
      const key = JSON.stringify(content);
      const known = ids.current.get(key);
      if (known) return known;
      const fresh = crypto.randomUUID();
      ids.current.set(key, fresh);
      return fresh;
    },
    taken(content: unknown) {
      ids.current.delete(JSON.stringify(content));
    },
  };
}
