/**
 * The default tab is the first family the server lets this person read. Until
 * the person picks a tab, a refused list moves on to the next one.
 */
import { useCallback, useState } from 'react';

export function useFirstOpenTab<K extends string>(keys: readonly K[]) {
  const [state, setState] = useState({ index: 0, picked: false });
  const pick = (key: K) => setState({ index: keys.indexOf(key), picked: true });
  const refused = useCallback(
    (key: K) =>
      setState((old) => {
        const at = keys.indexOf(key);
        if (old.picked || old.index !== at || at + 1 >= keys.length) return old;
        return { index: at + 1, picked: false };
      }),
    [keys]
  );
  return { current: keys[state.index], pick, refused };
}
