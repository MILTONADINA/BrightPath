/**
 * Platform Dashboard Hooks
 * 
 * React Query hooks for platform (super admin) pages
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/useToast';
import {
  fetchPlatformStats,
  fetchTenants,
  fetchTenantById,
  fetchTenantAnalytics,
  fetchSubscriptionPlans,
  fetchSupportTickets,
  updateSupportTicket,
  fetchPlatformAuditLogs,
  fetchSecurityAuditLogs,
  fetchScheduledJobs,
  fetchSystemHealth,
  fetchLiveActivityFeed,
  fetchRateLimitConfigs,
  fetchFilteredAuditLogs,
  fetchAuditLogActions,
  fetchAuditLogEntityTypes,
  type PlatformStats,
  type Tenant,
  type SubscriptionPlan,
  type SupportTicket,
  type AuditLogEntry,
  type SecurityAuditEvent,
  type ScheduledJob,
  type RateLimitConfig,
  type AuditLogFilters,
  type FilteredAuditLogEntry,
} from '@/lib/api/platform';

// Re-export types
export type { PlatformStats, Tenant, SubscriptionPlan, SupportTicket, AuditLogEntry, SecurityAuditEvent, ScheduledJob, RateLimitConfig, AuditLogFilters, FilteredAuditLogEntry };

// Platform Dashboard
export function usePlatformStats() {
  return useQuery({
    queryKey: ['platform-stats'],
    queryFn: fetchPlatformStats,
  });
}

// Tenant Management
export function useTenants() {
  return useQuery({
    queryKey: ['tenants'],
    queryFn: fetchTenants,
  });
}

export function useTenantById(id: string | undefined) {
  return useQuery({
    queryKey: ['tenant', id],
    queryFn: () => fetchTenantById(id!),
    enabled: !!id,
  });
}

export function useTenantAnalytics(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tenant-analytics', tenantId],
    queryFn: () => fetchTenantAnalytics(tenantId!),
    enabled: !!tenantId,
  });
}

// Subscriptions
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ['subscription-plans'],
    queryFn: fetchSubscriptionPlans,
  });
}

// Support
export function useSupportTickets(status?: string, search?: string) {
  const query = useInfiniteQuery({
    queryKey: ['support-tickets', status, search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchSupportTickets({ status, search, after: pageParam, limit: 50 }),
    getNextPageParam: (page) => page.meta.hasMore ? page.meta.nextCursor ?? undefined : undefined,
  });
  return {
    ...query,
    data: query.data?.pages.flatMap((page) => page.data),
    aggregates: query.data?.pages[0]?.aggregates,
  };
}

export function useUpdateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ticket }: { id: string; ticket: Partial<Pick<SupportTicket, 'status' | 'priority'>> }) =>
      updateSupportTicket(id, ticket),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-tickets'] }),
    // onError lives HERE, not in the caller. SupportTicketsDashboard only passes
    // a per-call onSuccess toast, so every failure mode was silent: the operator
    // saw the dropdown snap back with no explanation and assumed the status had
    // stuck. All three failure modes reject (network, 5xx, and the backend's
    // `{ success: false }` envelope which lib/api/platform/core.ts turns into a
    // throw), so one hook-level handler covers them all.
    onError: (error: Error) => {
      toast({
        title: "Couldn't update ticket",
        description: error.message || 'An error occurred. Please try again.',
        variant: 'destructive',
      });
    },
  });
}

// Audit Logs
export function usePlatformAuditLogs(limit = 100) {
  return useQuery({
    queryKey: ['platform-audit-logs', limit],
    queryFn: () => fetchPlatformAuditLogs(limit),
  });
}

export function useSecurityAuditLogs(limit = 100) {
  return useQuery({
    queryKey: ['security-audit-logs', limit],
    queryFn: () => fetchSecurityAuditLogs(limit),
  });
}

// System
export function useScheduledJobs() {
  return useQuery({
    queryKey: ['scheduled-jobs'],
    queryFn: fetchScheduledJobs,
  });
}

export function useSystemHealth() {
  return useQuery({
    queryKey: ['system-health'],
    queryFn: fetchSystemHealth,
    refetchInterval: 60000, // Refresh every minute
  });
}

export function useLiveActivityFeed(limit = 50, options?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: ['live-activity-feed', limit],
    queryFn: () => fetchLiveActivityFeed(limit),
    refetchInterval: options?.refetchInterval ?? 10000, // Default 10s if not provided
  });
}

// Bulk Tenant Operations
export function useBulkTenants() {
  return useQuery({
    queryKey: ['bulk-tenants'],
    queryFn: async () => {
      const { fetchTenantsWithPlans } = await import('@/lib/api/platform');
      return fetchTenantsWithPlans();
    },
  });
}

// Rate Limit Configuration
export function useRateLimitConfigs() {
  return useQuery({
    queryKey: ['rate-limit-configs'],
    queryFn: fetchRateLimitConfigs,
  });
}

// ========== PLATFORM AUDIT LOGS ==========
export interface PlatformAuditLogFilters {
  action?: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface PlatformAuditLogEntry {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  tenants?: { name: string };
}

// Note: simpler usePlatformAuditLogs(limit) exists above (line 80)
export function usePlatformAuditLogsFiltered(filters: PlatformAuditLogFilters) {
  return useQuery({
    queryKey: ['platform-audit-logs', filters],
    queryFn: () => fetchFilteredAuditLogs(filters),
  });
}

// Filter dropdown options for audit logs
export function useAuditLogActions() {
  return useQuery({
    queryKey: ['audit-log-actions'],
    queryFn: fetchAuditLogActions,
  });
}

export function useAuditLogEntityTypes() {
  return useQuery({
    queryKey: ['audit-log-entity-types'],
    queryFn: fetchAuditLogEntityTypes,
  });
}

// ========== CUSTOM REPORTS ==========
import { fetchCustomReports, type ReportDefinition } from '@/lib/api/platform';

export type { ReportDefinition };

export function useCustomReports() {
  return useQuery({
    queryKey: ['platform-custom-reports'],
    queryFn: fetchCustomReports,
    staleTime: 5 * 60 * 1000,
  });
}

// Mutations for custom reports
import { saveCustomReport, deleteCustomReport } from '@/lib/api/platform';

export function useCustomReportMutations() {
  const queryClient = useQueryClient();

  const saveReport = useMutation({
    mutationFn: (report: ReportDefinition) => saveCustomReport(report),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform-custom-reports'] });
    },
  });

  const deleteReport = useMutation({
    mutationFn: (reportId: string) => deleteCustomReport(reportId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform-custom-reports'] });
    },
  });

  return { saveReport, deleteReport };
}
