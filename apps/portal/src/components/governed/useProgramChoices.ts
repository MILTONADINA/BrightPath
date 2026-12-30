import { useQuery } from '@tanstack/react-query';
import { fetchAcademicProgramRows } from '@/lib/api/academic-list-pages';

interface Program { id: string; name?: string; code?: string }

/** Programmes of one school from the server list, so no programme id is typed. */
export function useProgramChoices(organizationId: string | null) {
  return useQuery({
    queryKey: ['governed', 'programs', organizationId],
    enabled: !!organizationId,
    retry: false,
    queryFn: async () => (await fetchAcademicProgramRows<Program>(organizationId ?? undefined))
      .map((p) => ({ value: p.id, label: p.name ?? p.code ?? p.id })),
  });
}
