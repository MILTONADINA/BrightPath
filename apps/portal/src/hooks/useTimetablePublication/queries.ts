/**
 * Read hooks for feature 89 publication operations. Every list is keyset-paged
 * (<= 100 per page) and loaded one page at a time on request; nothing fetches an
 * unbounded set. The tenant and school are derived by the backend from the
 * session, never sent by the client.
 */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchCurrentPublication,
  fetchTimetableVersions,
  fetchUtilizationReport,
  fetchVersionDeliveries,
  fetchVersionExceptions,
} from "./api";
import type { CursorPage, UtilizationQuery } from "./types";

export const timetablePublicationKeys = {
  all: ["timetable-publication"] as const,
  versions: (tenantId: string | null | undefined, periodId: string | undefined) =>
    ["timetable-publication", "versions", tenantId, periodId] as const,
  exceptions: (tenantId: string | null | undefined, versionId: string | undefined) =>
    ["timetable-publication", "exceptions", tenantId, versionId] as const,
  deliveries: (tenantId: string | null | undefined, versionId: string | undefined) =>
    ["timetable-publication", "deliveries", tenantId, versionId] as const,
  current: (tenantId: string | null | undefined, periodId: string | undefined) =>
    ["timetable-publication", "current", tenantId, periodId] as const,
  utilization: (tenantId: string | null | undefined, query: UtilizationQuery | null) =>
    ["timetable-publication", "utilization", tenantId, query] as const,
};

function nextCursorOf<T>(page: CursorPage<T>): string | null | undefined {
  return page.hasMore && page.nextCursor ? page.nextCursor : undefined;
}

/** Published, superseded and withdrawn versions (and drafts) of one period. */
export function useTimetableVersions(periodId: string | undefined) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  return useInfiniteQuery({
    queryKey: timetablePublicationKeys.versions(tenantId, periodId),
    queryFn: ({ pageParam }) => fetchTimetableVersions(periodId as string, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: nextCursorOf,
    enabled: !!tenantId && !!periodId,
    // Authority and publication state change on the server; never serve a stale list as current.
    staleTime: 0,
  });
}

export function useVersionExceptions(versionId: string | undefined) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  return useInfiniteQuery({
    queryKey: timetablePublicationKeys.exceptions(tenantId, versionId),
    queryFn: ({ pageParam }) => fetchVersionExceptions(versionId as string, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: nextCursorOf,
    enabled: !!tenantId && !!versionId,
    staleTime: 0,
  });
}

export function useVersionDeliveries(versionId: string | undefined) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  return useInfiniteQuery({
    queryKey: timetablePublicationKeys.deliveries(tenantId, versionId),
    queryFn: ({ pageParam }) => fetchVersionDeliveries(versionId as string, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: nextCursorOf,
    enabled: !!tenantId && !!versionId,
    staleTime: 0,
  });
}

/** The current publication and its pointer version, needed as the withdraw base. */
export function useCurrentPublication(periodId: string | undefined) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  return useQuery({
    queryKey: timetablePublicationKeys.current(tenantId, periodId),
    queryFn: () => fetchCurrentPublication(periodId as string),
    enabled: !!tenantId && !!periodId,
    staleTime: 0,
  });
}

/** Utilization report; the query only runs for a complete, ordered interval. */
export function useTimetableUtilization(query: UtilizationQuery | null) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const ready =
    !!query && !!query.periodId && !!query.from && !!query.to && query.from <= query.to;
  return useQuery({
    queryKey: timetablePublicationKeys.utilization(tenantId, query),
    queryFn: () => fetchUtilizationReport(query as UtilizationQuery),
    enabled: !!tenantId && ready,
    staleTime: 0,
  });
}
