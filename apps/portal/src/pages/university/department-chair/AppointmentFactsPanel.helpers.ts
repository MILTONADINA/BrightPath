import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchAppointmentFacts } from './appointmentFactsApi';

export function appointmentFactsQueryKey(organizationId: string | null) {
  return ['university', 'appointments', organizationId] as const;
}

/** All loaded appointment facts for one school, keyset-paged by the server. */
export function useAppointmentFacts(organizationId: string | null) {
  return useInfiniteQuery({
    queryKey: appointmentFactsQueryKey(organizationId),
    queryFn: ({ pageParam }) => fetchAppointmentFacts(organizationId as string, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    enabled: !!organizationId,
  });
}
