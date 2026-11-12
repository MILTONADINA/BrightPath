import { useDebounce } from '@/hooks/useDebounce';
import { useStudents } from '@/hooks/useStudents';
import type { Student } from '@/lib/api/students';
import { filterStudentsBySearch } from './studentsSearchFilter';

/**
 * Students-page search: server-side `search` (the list DTO accepts it as of
 * 35404b52, so matches beyond page 1 are found) debounced at 400ms, with the
 * client-side filter narrowing the current result instantly while the
 * refetch is in flight.
 */
export function useStudentsSearch(searchQuery: string): {
  students: Student[];
  isLoading: boolean;
  error: Error | null;
} {
  const debouncedSearch = useDebounce(searchQuery.trim(), 400);
  const {
    data: studentsResponse,
    isLoading,
    error,
  } = useStudents(debouncedSearch ? { search: debouncedSearch } : undefined);
  const students = filterStudentsBySearch(studentsResponse ?? [], searchQuery);
  return { students, isLoading, error };
}
