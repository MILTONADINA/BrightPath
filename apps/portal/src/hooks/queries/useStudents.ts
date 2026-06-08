
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getStudentStats } from '@/lib/api/students';
// Import models from types/models
import { CreateStudentInput, UpdateStudentInput } from '@/lib/api/students';
import type { Student } from '@/types/models';

import { fetchStudents, StudentsListParams } from '@/lib/api/students';

export const useStudents = (params: StudentsListParams = {}) => {
  return useQuery({
    queryKey: ['students', params],
    queryFn: async () => {
      // Return the students array directly. Every consumer treats the result
      // as an array (.map/.find/.filter/.length); the previous { data, meta }
      // wrapper made `students.map` crash ("students?.map is not a function")
      // on every dialog/dropdown that renders the list. `meta.total` was unused.
      const result = await fetchStudents(params);
      return result.students;
    },
    // Remove enabled check or verify if organizationId/tenantId is required. 
    // fetchStudents handles empty params safely.
  });
};

export const useStudent = (id: string) => {
  return useQuery({
    queryKey: ['students', id],
    queryFn: async () => {
      const { data, error } = await api.students.get(id);
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
};

export const useCreateStudent = () => {
  const queryClient = useQueryClient();
  return useMutation<Student, Error, CreateStudentInput>({
    mutationFn: async (data) => {
      const { data: created, error } = await api.students.create(data);
      if (error) throw error;
      if (!created) throw new Error('Failed to create student');
      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
};

export const useUpdateStudent = () => {
  const queryClient = useQueryClient();
  return useMutation<Student, Error, { id: string; data: UpdateStudentInput }>({
    mutationFn: async ({ id, data }) => {
      const { data: updated, error } = await api.students.update(id, data);
      if (error) throw error;
      if (!updated) throw new Error('Failed to update student');
      return updated;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students', variables.id] });
    },
  });
};

export const useDeleteStudent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await api.students.delete(id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
};

export const useSchoolStudentStats = (organizationId?: string) => {
  return useQuery({
    queryKey: ['student-stats-aggregate', organizationId],
    queryFn: async () => {
      // Use the API function we imported
      if (!organizationId) return { total: 0, active: 0 };
      const stats = await getStudentStats(organizationId);
      return { active: stats.total, ...stats }; // Map 'total' to 'active' for dashboard compatibility if needed
    },
    enabled: true, // Always enabled, returns 0 if no ID
  });
};
