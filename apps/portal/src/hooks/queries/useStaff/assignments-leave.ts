/**
 * Staff - subject assignments. The legacy leave hooks were retired with the
 * role-gated /staff/leave approve/reject routes (feature 43); leave uses
 * '@/lib/api/work-leave/leave'.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  assignSubjectToStaff,
  removeSubjectAssignment,
  fetchStaffAssignments,
  fetchAllStaffAssignments,
  type Staff,
} from '@/lib/api/staff';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { staffKeys } from './keys';

export function useAssignSubject() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: Parameters<typeof assignSubjectToStaff>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'update', 'staff', input.staffId);

      const result = await assignSubjectToStaff(input);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'staff.subject_assigned',
        entityType: 'staff_assignment',
        details: { staffId: input.staffId, subjectId: input.subjectId },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: staffKeys.assignments(variables.staffId),
      });
      toast.success('Subject assigned successfully');
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign subject: ${error.message}`);
    },
  });
}

export function useRemoveSubjectAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'update', 'staff');

      const result = await removeSubjectAssignment(assignmentId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'staff.subject_removed',
        entityType: 'staff_assignment',
        entityId: assignmentId,
        details: { removed: true },
      });

      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: staffKeys.all });
      toast.success('Subject assignment removed');
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove assignment: ${error.message}`);
    },
  });
}

export function useStaffAssignments(staffId: string, academicYearId?: string) {
  return useQuery({
    queryKey: staffKeys.assignments(staffId, academicYearId),
    queryFn: () => fetchStaffAssignments(staffId, academicYearId),
    enabled: !!staffId,
  });
}

export function useAllStaffAssignments(staff: Staff[] | undefined) {
  return useQuery({
    queryKey: [...staffKeys.all, 'assignments', 'all', staff?.map((member) => member.id)],
    queryFn: () => fetchAllStaffAssignments(staff ?? []),
    enabled: staff !== undefined,
  });
}
