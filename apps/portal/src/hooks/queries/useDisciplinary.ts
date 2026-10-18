/**
 * React Query Hooks for Disciplinary Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as disciplinaryApi from '@/lib/api/disciplinary';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { DisciplinaryIncident, DisciplinaryAction, CreateIncidentInput } from '@/lib/api/disciplinary';

// Queries
export function useDisciplinaryIncidents(studentId?: string, status?: disciplinaryApi.DisciplinaryIncident['status']) { return useQuery({ queryKey: ['disciplinary-incidents', studentId, status], queryFn: () => disciplinaryApi.fetchDisciplinaryIncidents(studentId, status) }); }
export function useIncident(id: string) { return useQuery({ queryKey: ['disciplinary-incidents', id], queryFn: () => disciplinaryApi.fetchIncidentById(id), enabled: !!id }); }
export function useDisciplinaryStats() { return useQuery({ queryKey: ['disciplinary-stats'], queryFn: disciplinaryApi.getDisciplinaryStats }); }

// Mutations
export function useCreateIncident() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (incident: disciplinaryApi.CreateIncidentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "disciplinary_incidents");
      const result = await disciplinaryApi.createIncident(incident);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "disciplinary_incident.created", entityType: "disciplinary_incident", entityId: result?.id, details: { studentId: incident.student_id, type: incident.incident_type } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['disciplinary-incidents'] }); toast.success('Incident reported successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to report incident'); },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<disciplinaryApi.DisciplinaryIncident> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "disciplinary_incidents", id);
      const result = await disciplinaryApi.updateIncident(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "disciplinary_incident.updated", entityType: "disciplinary_incident", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['disciplinary-incidents'] }); toast.success('Incident updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update incident'); },
  });
}

export function useResolveIncident() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "disciplinary_incidents", id);
      const result = await disciplinaryApi.resolveIncident(id, notes);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "disciplinary_incident.resolved", entityType: "disciplinary_incident", entityId: id, details: { resolved: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['disciplinary-incidents'] }); toast.success('Incident resolved'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to resolve incident'); },
  });
}

export function useAddDisciplinaryAction() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (action: Parameters<typeof disciplinaryApi.addDisciplinaryAction>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "disciplinary_actions");
      const result = await disciplinaryApi.addDisciplinaryAction(action);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "disciplinary_action.added", entityType: "disciplinary_action", entityId: result?.id, details: { incidentId: action.incident_id, actionType: action.action_type } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['disciplinary-incidents'] }); toast.success('Action added'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to add action'); },
  });
}

export function useMarkParentNotified() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (incidentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "disciplinary_incidents", incidentId);
      const result = await disciplinaryApi.markParentNotified(incidentId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "disciplinary_incident.parent_notified", entityType: "disciplinary_incident", entityId: incidentId, details: { parentNotified: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['disciplinary-incidents'] }); toast.success('Parent notification recorded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record notification'); },
  });
}
