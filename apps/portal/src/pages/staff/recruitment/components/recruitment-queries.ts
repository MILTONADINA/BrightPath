/** Shared recruitment reads for the picker and the pages that act on one application. */
import { useQuery } from '@tanstack/react-query';
import { listApplicationInbox, listRequisitions } from '@/lib/api/recruitment';

export function useRequisitionById(requisitionId: string | null) {
  const list = useQuery({
    queryKey: ['recruitment', 'requisitions', 'published'],
    queryFn: () => listRequisitions({ status: 'published', limit: 100 }),
  });
  return { list, requisition: list.data?.data.find((row) => row.id === requisitionId) ?? null };
}

export function useInboxItem(requisitionId: string | null, applicationId: string | null) {
  const inbox = useQuery({
    queryKey: ['recruitment', 'inbox', requisitionId, 'picker'],
    queryFn: () => listApplicationInbox(requisitionId as string, { limit: 100 }),
    enabled: requisitionId !== null,
  });
  return { inbox, application: inbox.data?.data.find((row) => row.id === applicationId) ?? null };
}
