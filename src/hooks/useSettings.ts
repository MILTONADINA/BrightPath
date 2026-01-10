/**
 * Settings & Security Hooks
 * 
 * React Query hooks for settings and security pages
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchAISettings,
  fetchAdmissionNumberSettings,
  fetchTenantsForContracts,
  fetchContractOverrides,
  fetchSecurityEvents,
  fetchAuditLogs,
  fetchUserSessions,
  type AISettings,
  type AdmissionNumberSettings,
  type ContractOverride,
  type SecurityEvent,
  type UserSession,
} from '@/lib/api/settings';

// Re-export types
export type { AISettings, AdmissionNumberSettings, ContractOverride, SecurityEvent, UserSession };

// AI Settings
export function useAISettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['ai-settings', tenantId],
    queryFn: () => fetchAISettings(tenantId!),
    enabled: !!tenantId,
  });
}

// Admission Number Settings
export function useAdmissionNumberSettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['admission-number-settings', tenantId],
    queryFn: () => fetchAdmissionNumberSettings(tenantId!),
    enabled: !!tenantId,
  });
}

// Contract Overrides
export function useTenantsForContracts() {
  return useQuery({
    queryKey: ['tenants-for-contracts'],
    queryFn: fetchTenantsForContracts,
  });
}

export function useContractOverrides(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['contract-overrides', tenantId],
    queryFn: () => fetchContractOverrides(tenantId!),
    enabled: !!tenantId,
  });
}

// Security
export function useSecurityEvents(tenantId: string | undefined, limit = 100) {
  return useQuery({
    queryKey: ['security-events', tenantId, limit],
    queryFn: () => fetchSecurityEvents(tenantId!, limit),
    enabled: !!tenantId,
  });
}

export function useSecurityAuditLogs(tenantId: string | undefined, limit = 100) {
  return useQuery({
    queryKey: ['security-audit-logs', tenantId, limit],
    queryFn: () => fetchAuditLogs(tenantId!, limit),
    enabled: !!tenantId,
  });
}

// Sessions
export function useUserSessions(userId: string | undefined) {
  return useQuery({
    queryKey: ['user-sessions', userId],
    queryFn: () => fetchUserSessions(userId!),
    enabled: !!userId,
  });
}
