import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';

interface Program { id: string; name?: string; code?: string }

/** Programmes from GET /programs (first 100), so no programme id is typed. */
export function useProgramChoices() {
  return useQuery({
    queryKey: ['governed', 'programs'],
    retry: false,
    queryFn: async () => {
      const { data } = await backendApi.get<Program[] | { data: Program[] }>('/programs', { params: { limit: 100 } });
      const rows = Array.isArray(data) ? data : data.data;
      return rows.map((p) => ({ value: p.id, label: p.name ?? p.code ?? p.id }));
    },
  });
}
