/**
 * React Query Hooks for Student Services - with authorization
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as studentsApi from '@/lib/api/students';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Student, CreateStudentInput, UpdateStudentInput } from '@/lib/api/students';

async function invalidateStudentListsAndStats(queryClient: QueryClient) {
  // Students.tsx renders totals from this separate key; without invalidating it,
  // create/delete/import/status actions update the list but leave its cards stale.
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['students'] }),
    queryClient.invalidateQueries({ queryKey: ['student-stats'] }),
  ]);
}

export function useStudents(params?: studentsApi.StudentsListParams) { return useQuery({ queryKey: ['students', params], queryFn: () => studentsApi.fetchStudents(params || {}) }); }
export function useStudent(id: string) { return useQuery({ queryKey: ['students', id], queryFn: () => studentsApi.fetchStudentById(id), enabled: !!id }); }
export function useStudentStats(organizationId?: string) { return useQuery({ queryKey: ['student-stats', organizationId], queryFn: () => studentsApi.getStudentStats(organizationId) }); }

export function useCreateStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: studentsApi.CreateStudentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "students");
      const result = await studentsApi.createStudent(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "student.created", entityType: "student", entityId: result?.id, details: { firstName: input.first_name, lastName: input.last_name } });
      return result;
    },
    onSuccess: async () => { await invalidateStudentListsAndStats(queryClient); toast.success('Student created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create student'); },
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: studentsApi.UpdateStudentInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "students", id);
      const result = await studentsApi.updateStudent(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "student.updated", entityType: "student", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['students'] }); toast.success('Student updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "students", id);
      const result = await studentsApi.deleteStudent(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "student.deleted", entityType: "student", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await invalidateStudentListsAndStats(queryClient); toast.success('Student removed'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to remove'); },
  });
}

export function useBulkImportStudents() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (students: Parameters<typeof studentsApi.bulkImportStudents>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "students");
      const result = await studentsApi.bulkImportStudents(students);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "students.bulk_imported", entityType: "student", details: { count: students.length } });
      return result;
    },
    onSuccess: async (data) => { await invalidateStudentListsAndStats(queryClient); toast.success(`${data.success} students imported`); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to import'); },
  });
}

export function useUpdateStudentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ studentId, status }: { studentId: string; status: "active" | "suspended" | "graduated" | "withdrawn" }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "students", studentId);
      const result = await studentsApi.setStudentStatus(studentId, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "student.status_updated", entityType: "student", entityId: studentId, details: { status } });
      return result;
    },
    onSuccess: async (_, variables) => {
      await invalidateStudentListsAndStats(queryClient);
      await queryClient.invalidateQueries({ queryKey: ['students', variables.studentId] });
      toast.success(`Student marked as ${variables.status}`);
    },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update status'); },
  });
}
