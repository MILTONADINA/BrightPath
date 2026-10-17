/**
 * Boarding - stats and tertiary (hostels, mess bills)
 */

import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import type { BoardingStats, UniversityHostel, MessBill } from './types';
import { fetchAllRows } from '@/lib/api/pagination';

export function useBoardingStats() {
  return useQuery({
    queryKey: ["boarding-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/boarding/stats");
      // backendApi already unwraps the {success,data} envelope.
      return (data?.data ?? data ?? null) as BoardingStats;
    },
  });
}

export function useUniversityHostels(filters?: { type?: string; status?: string }) {
  return useQuery({
    queryKey: ["university-hostels", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.type) params.append("type", filters.type);
      if (filters?.status) params.append("status", filters.status);
      const { data } = await backendApi.get(`/boarding/hostels?${params}`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as UniversityHostel[];
    },
  });
}

export function useMessBills(filters?: { studentId?: string; period?: string; status?: string }) {
  return useQuery({
    queryKey: ["mess-bills", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.period) params.append("period", filters.period);
      if (filters?.status) params.append("status", filters.status);
      return fetchAllRows<MessBill>((after) => {
        const pageParams = new URLSearchParams(params);
        if (after) pageParams.set('after', after);
        return backendApi.get(`/boarding/mess-bills?${pageParams}`);
      });
    },
  });
}
