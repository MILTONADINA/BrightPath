import { useQuery } from '@tanstack/react-query';
import { fetchStaffChoices, type StaffChoice, type StaffChoiceList } from '@/lib/api/tertiary-staff-choices';

/** Prefix of every list, so a saved draft or publication refreshes them all. */
export const STAFF_CHOICES_KEY = 'tertiary-staff-choices';

export interface StaffChoices {
  items: StaffChoice[];
  state: 'loading' | 'failed' | 'ready';
  retry: () => void;
}

export function useStaffChoices(
  list: StaffChoiceList,
  organizationId: string,
  query: Record<string, string> = {},
  enabled = true,
): StaffChoices {
  const result = useQuery({
    queryKey: [STAFF_CHOICES_KEY, organizationId, list, query],
    queryFn: () => fetchStaffChoices(list, { organization_id: organizationId, ...query }),
    enabled,
    // A list that moved by itself would change the base version of a request whose answer was lost.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return {
    items: result.data ?? [],
    state: result.isError ? 'failed' : result.data || !enabled ? 'ready' : 'loading',
    retry: () => { void result.refetch(); },
  };
}
