/**
 * TVET - dashboard hooks (principal, liaison, HOD, workshop, instructor)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import {
  fetchTVETPrincipalStats,
  fetchTrades,
  fetchPartners,
  fetchTVETLiaisonStats,
  fetchPlacements,
  fetchTVETHODStats,
  fetchCompetencyUnitsWithAssignments,
  fetchTVETWorkshopStats,
  fetchEquipment,
  fetchInstructorUnits,
  fetchPendingAssessmentsCount,
  fetchInstructorWorkload,
  fetchCompetencyPassRates,
  assignInstructorToUnit,
  fetchPendingLogbooksCount,
  fetchInstructorTraineeCount,
  updateEquipmentStatus,
  logEquipmentMaintenance,
  type TVETPrincipalStats,
  type TVETLiaisonStats,
  type TVETHODStats,
  type TVETWorkshopStats,
  type Trade,
  type Partner,
  type Placement,
  type Equipment,
} from '@/lib/api/tvet';

// Re-export types for direct use in components
export type { TVETPrincipalStats, TVETLiaisonStats, TVETHODStats, TVETWorkshopStats, Trade, Partner, Placement, Equipment };

// Principal Dashboard
export function useTVETPrincipalStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-principal-stats', tenantId],
    queryFn: () => fetchTVETPrincipalStats(),
    enabled: !!tenantId,
  });
}

export function useTVETTrades(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-trades', tenantId],
    queryFn: () => fetchTrades(),
    enabled: !!tenantId,
  });
}

export function useTVETPartners(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-partners', tenantId],
    queryFn: () => fetchPartners(),
    enabled: !!tenantId,
  });
}

// Liaison Dashboard
export function useTVETLiaisonStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['liaison-stats', tenantId],
    queryFn: () => fetchTVETLiaisonStats(),
    enabled: !!tenantId,
  });
}

export function useTVETPlacements(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['liaison-placements', tenantId],
    queryFn: () => fetchPlacements(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard
export function useTVETHODStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['hod-tvet-stats', tenantId],
    queryFn: () => fetchTVETHODStats(),
    enabled: !!tenantId,
  });
}

export function useTVETCompetencyUnits(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['hod-competency-units', tenantId],
    queryFn: () => fetchCompetencyUnitsWithAssignments(),
    enabled: !!tenantId,
  });
}

// Workshop Dashboard
export function useTVETWorkshopStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['workshop-stats', tenantId],
    queryFn: () => fetchTVETWorkshopStats(),
    enabled: !!tenantId,
  });
}

export function useTVETEquipment(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['workshop-equipment', tenantId],
    queryFn: () => fetchEquipment(),
    enabled: !!tenantId,
  });
}

// Instructor Dashboard
export function useTVETInstructorUnits(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-units', tenantId, userId],
    queryFn: () => fetchInstructorUnits(),
    enabled: !!tenantId && !!userId,
  });
}

export function useTVETPendingAssessments(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-pending-assessments', tenantId, userId],
    queryFn: () => fetchPendingAssessmentsCount(),
    enabled: !!tenantId && !!userId,
  });
}

// HOD Dashboard - Instructor Workload
export function useTVETInstructorWorkload(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-workload', tenantId],
    queryFn: () => fetchInstructorWorkload(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard - Competency Pass Rates
export function useTVETCompetencyPassRates(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['competency-pass-rates', tenantId],
    queryFn: () => fetchCompetencyPassRates(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard - Assign Instructor Mutation
export function useTVETAssignInstructor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ unitId, instructorId }: { unitId: string; instructorId: string }) => {
      if (!profile?.tenant_id) throw new Error('Not authenticated');
      await assignInstructorToUnit(profile.tenant_id, unitId, instructorId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tvet-competency-units'] });
      await queryClient.invalidateQueries({ queryKey: ['instructor-workload'] });
      toast({
        title: 'Instructor Assigned',
        description: 'The instructor has been assigned to the unit.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: `Failed to assign instructor: ${error.message}`,
        variant: 'destructive',
      });
    },
  });
}

export function useAttachmentStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-attachment-stats', tenantId],
    queryFn: async () => {
      // The dedicated /tvet/attachments/stats route does not exist — 'stats'
      // collides with @Get('attachments/:id') (ParseUUIDPipe) → 400. Use the
      // real /tvet/stats overview and project the fields the card consumes.
      const { data } = await backendApi.get('/tvet/stats');
      const stats = (data?.data ?? data ?? {}) as {
        activeAttachments?: number;
        pendingAttachmentApprovals?: number;
      };
      return {
        pending: stats.pendingAttachmentApprovals ?? 0,
        active: stats.activeAttachments ?? 0,
        completed: 0,
      } as { pending: number; active: number; completed: number };
    },
    enabled: !!tenantId,
  });
}

// ========== INSTRUCTOR DASHBOARD HOOKS ==========
export function useInstructorPendingLogbooks(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-pending-logbooks', tenantId],
    queryFn: () => fetchPendingLogbooksCount(),
    enabled: !!tenantId,
  });
}

export function useInstructorTraineeCount(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-trainees', tenantId, userId],
    queryFn: () => fetchInstructorTraineeCount(),
    enabled: !!tenantId && !!userId,
  });
}

// ============================================================================
// WORKSHOP EQUIPMENT MUTATION HOOKS
// ============================================================================

export function useUpdateEquipmentStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ equipmentId, status }: { equipmentId: string; status: Equipment['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'workshop_equipment', equipmentId);
      await updateEquipmentStatus(equipmentId, status);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'equipment.status_updated',
        entityType: 'workshop_equipment',
        entityId: equipmentId,
        details: { status }
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workshop-equipment'] });
      await queryClient.invalidateQueries({ queryKey: ['workshop-stats'] });
      toast({ title: 'Status Updated', description: 'Equipment status has been updated.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: `Failed to update status: ${error.message}`, variant: 'destructive' });
    },
  });
}

export function useLogEquipmentMaintenance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ equipmentId, notes }: { equipmentId: string; notes: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'workshop_equipment', equipmentId);
      await logEquipmentMaintenance(equipmentId, notes);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'equipment.maintenance_logged',
        entityType: 'workshop_equipment',
        entityId: equipmentId,
        details: { notes }
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workshop-equipment'] });
      await queryClient.invalidateQueries({ queryKey: ['maintenance-due'] });
      await queryClient.invalidateQueries({ queryKey: ['workshop-stats'] });
      toast({ title: 'Maintenance Logged', description: 'Equipment maintenance has been recorded.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: `Failed to log maintenance: ${error.message}`, variant: 'destructive' });
    },
  });
}
