import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { allocationOptions, listRooms } from '@/lib/api/tertiary-accommodation';

export const HOSTELS_KEY = ['tertiary-hostels'] as const;

/** One write; every hostel read is taken again afterwards. */
export function useHostelAction(onDone?: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => {
      onDone?.();
      return client.invalidateQueries({ queryKey: HOSTELS_KEY });
    },
  });
}

export function useRooms(hostelId: string) {
  return useInfiniteQuery({
    queryKey: [...HOSTELS_KEY, 'rooms', hostelId],
    queryFn: ({ pageParam }) => listRooms(hostelId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function useAllocationOptions(hostelId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [...HOSTELS_KEY, 'options', hostelId],
    queryFn: ({ pageParam }) => allocationOptions(hostelId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled,
  });
}
