import { useCallback, useEffect, useState } from 'react';
import { type InstitutionErrorState, institutionErrorState } from './institutionErrors';
import { intentFor } from './intents';
import type { DraftHead, LatestDraft, newIntent } from './institutionsApi';

type Intent = ReturnType<typeof newIntent>;

/** Reads the newest draft and runs the save and publish acts for one school. */
export function useDraftAct<T extends DraftHead>(
  organizationId: string,
  read: (organizationId: string) => Promise<LatestDraft<T>>,
  reload: () => Promise<void>,
) {
  const [latest, setLatest] = useState<LatestDraft<T> | null>(null);
  const [loadState, setLoadState] = useState<InstitutionErrorState | null>(null);
  const [failure, setFailure] = useState<InstitutionErrorState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLatest(await read(organizationId));
      setLoadState(null);
    } catch (error) {
      setLoadState(institutionErrorState(error));
    }
  }, [organizationId, read]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (name: string, content: unknown, send: (intent: Intent) => Promise<unknown>) => {
    const { intent, settle } = intentFor(name, organizationId, content);
    setBusy(true);
    setFailure(null);
    try {
      await send(intent);
      settle();
      await Promise.all([load(), reload()]);
    } catch (error) {
      const state = institutionErrorState(error);
      setFailure(state);
      // What the screen showed is stale: read it again.
      if (state.kind === 'conflict') await load();
    } finally {
      setBusy(false);
    }
  };

  return { latest, loadState, failure, busy, act };
}
