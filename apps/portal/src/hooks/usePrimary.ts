/**
 * Primary School Hooks
 * 
 * React Query hooks for primary school pages
 */

import { useQuery } from '@tanstack/react-query';
import { fetchReadingLevelsWithStudents, type ReadingStudentData } from '@/lib/api/primary';

export type { ReadingStudentData };

/**
 * Hook for fetching reading level data for students
 * Used by ReadingProgram page
 */
export function useReadingLevelsWithStudents(tenantId: string | undefined, classId?: string) {
  return useQuery<ReadingStudentData[]>({
    queryKey: ['reading-levels', tenantId, classId],
    queryFn: () => fetchReadingLevelsWithStudents(tenantId!, classId),
    enabled: !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

