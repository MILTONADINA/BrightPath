/** b0101: one save with one intent per content, and an honest failure text. */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { savedNothing, stepFailureMessage, useContentIntent } from '../admissions/case-step-api';
import { backendApi } from '@/lib/backend-api';

/** One write, identified by its intent both in the body and the header. */
async function send<T>(path: string, content: object, intentId: string): Promise<T> {
  const response = await backendApi.post<T>(
    `/tertiary/${path}`,
    { ...content, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}

export function useSetupWrite<T = unknown>(onSaved?: (result: T) => void) {
  const client = useQueryClient();
  const { intentFor, settle } = useContentIntent();
  const [failure, setFailure] = useState<string | null>(null);
  const write = useMutation({
    mutationFn: ({ path, content }: { path: string; content: object }) =>
      send<T>(path, content, intentFor({ path, ...content })),
    // The id is kept after success: a second press is a replay, never a second write.
    onSuccess: (result) => {
      setFailure(null);
      onSaved?.(result);
      void client.invalidateQueries({ queryKey: ['tertiary-setup'] });
    },
    onError: (error, { path, content }) => {
      if (savedNothing(error)) settle({ path, ...content });
      setFailure(stepFailureMessage(error));
    },
  });
  return { write, failure };
}
