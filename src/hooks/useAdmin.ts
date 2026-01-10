/**
 * Admin Dashboard Hooks
 * 
 * React Query hooks for admin-facing pages
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchAdminStats,
  fetchUsersWithRoles,
  fetchAllRoles,
  fetchSchoolSettings,
  fetchTerms,
  fetchAcademicYears,
  fetchPrograms,
  fetchResearchProjects,
  fetchIntegrations,
  type AdminStats,
  type UserProfile,
  type SchoolSettings,
  type Term,
  type AcademicYear,
  type Program,
  type ResearchProject,
  type Integration,
} from '@/lib/api/admin';

// Re-export types
export type { AdminStats, UserProfile, SchoolSettings, Term, AcademicYear, Program, ResearchProject, Integration };

// Dashboard
export function useAdminStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['admin-stats', tenantId],
    queryFn: () => fetchAdminStats(tenantId!),
    enabled: !!tenantId,
  });
}

// Users & Roles
export function useUsersWithRoles(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['users-with-roles', tenantId],
    queryFn: () => fetchUsersWithRoles(tenantId!),
    enabled: !!tenantId,
  });
}

export function useAllRoles() {
  return useQuery({
    queryKey: ['all-roles'],
    queryFn: fetchAllRoles,
  });
}

// School Settings
export function useSchoolSettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['school-settings', tenantId],
    queryFn: () => fetchSchoolSettings(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTerms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms', tenantId],
    queryFn: () => fetchTerms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useAcademicYears(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['academic-years', tenantId],
    queryFn: () => fetchAcademicYears(tenantId!),
    enabled: !!tenantId,
  });
}

// Programs
export function usePrograms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['programs', tenantId],
    queryFn: () => fetchPrograms(tenantId!),
    enabled: !!tenantId,
  });
}

// Research Projects
export function useResearchProjects(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['research-projects', tenantId],
    queryFn: () => fetchResearchProjects(tenantId!),
    enabled: !!tenantId,
  });
}

// Integrations
export function useIntegrations(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['integrations', tenantId],
    queryFn: () => fetchIntegrations(tenantId!),
    enabled: !!tenantId,
  });
}
