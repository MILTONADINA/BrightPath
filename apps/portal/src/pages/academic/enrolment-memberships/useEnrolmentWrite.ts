/**
 * Sends an enrolment write (online only). One intent id per content, sent as the
 * body `intent_id` and the `Idempotency-Key` header; nothing on screen changes
 * until the server answers.
 */
import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import { enrolmentFailure } from '@/lib/api/enrolment-memberships/failure';

export function useEnrolmentWrite<Content extends object, Result>(
  path: string,
  onDone: (result: Result, content: Content) => void,
) {
  const intent = useRef<{ key: string; id: string } | null>(null);
  const mutation = useMutation({
    retry: false,
    mutationFn: async ({ content, intentId }: { content: Content; intentId: string }) => {
      const { data } = await backendApi.post<Result>(
        path,
        { ...content, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } },
      );
      return data;
    },
    onSuccess: (result, { content }) => {
      intent.current = null;
      onDone(result, content);
    },
    onError: (error) => {
      if (enrolmentFailure(error).kind === 'refused') intent.current = null;
    },
  });

  return {
    pending: mutation.isPending,
    result: mutation.data,
    failure: mutation.isError ? enrolmentFailure(mutation.error) : null,
    submit(content: Content) {
      const key = JSON.stringify(content);
      const id = intent.current?.key === key ? intent.current.id : crypto.randomUUID();
      intent.current = { key, id };
      mutation.mutate({ content, intentId: id });
    },
    startNewRequest() {
      intent.current = null;
      mutation.reset();
    },
  };
}
