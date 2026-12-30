/** Names the ids a record screen already shows, however many the school has. */
import { useQueries } from '@tanstack/react-query';
import { recordChoicePage, type ChoiceKind } from './recordApi';

/** The server takes at most this many ids in one read. */
const PER_READ = 100;

export function useChoiceLabels(kind: ChoiceKind, ids: readonly string[]) {
  const wanted = [...new Set(ids.filter(Boolean))];
  const chunks = Array.from({ length: Math.ceil(wanted.length / PER_READ) }, (_, i) =>
    wanted.slice(i * PER_READ, (i + 1) * PER_READ),
  );
  const reads = useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: ['record-choices', kind, 'ids', chunk.join(',')],
      queryFn: () => recordChoicePage(kind, { ids: chunk.join(',') }),
      retry: false,
    })),
  });
  const labels = new Map(reads.flatMap((read) => read.data?.choices ?? []).map((c) => [c.value, c.label]));
  return (id: string) => labels.get(id);
}
