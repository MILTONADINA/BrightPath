import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchCommunicationManagementPage } from '@/lib/api/communication/list-pages';

export function useCommunicationPages(limit = 50) {
  const { profile } = useAuth();
  return useInfiniteQuery({
    queryKey: ['communications', 'pages', profile?.tenant_id, limit],
    queryFn: ({ pageParam }) => {
      if (!profile?.tenant_id) throw new Error('No tenant context');
      return fetchCommunicationManagementPage(limit, pageParam);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? (lastPage.meta.nextCursor ?? undefined) : undefined,
    enabled: !!profile?.tenant_id,
  });
}
