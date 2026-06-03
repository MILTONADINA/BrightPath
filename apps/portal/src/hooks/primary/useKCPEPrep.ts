import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchKCPEPrepModules,
  fetchKCPEStudentProgress,
  updateKCPEStudentProgress,
  getKCPEStats,
  fetchActiveStudents,
  type KCPEPrepModule,
} from "@/lib/api/institution";
import { toast } from "sonner";

export function useKCPEPrep(
  tenantId?: string,
  selectedSubject: string = "all",
  selectedStudent: string = ""
) {
  const queryClient = useQueryClient();

  const studentsQuery = useQuery({
    queryKey: ["primary-students", tenantId],
    queryFn: () => fetchActiveStudents(tenantId!),
    enabled: !!tenantId,
  });

  const modulesQuery = useQuery({
    queryKey: ["kcpe-modules", tenantId, selectedSubject],
    queryFn: () =>
      fetchKCPEPrepModules(
        tenantId!,
        selectedSubject !== "all" ? (selectedSubject as KCPEPrepModule["subject"]) : undefined
      ),
    enabled: !!tenantId,
  });

  const progressQuery = useQuery({
    queryKey: ["kcpe-progress", tenantId, selectedStudent],
    queryFn: () => fetchKCPEStudentProgress(tenantId!, selectedStudent),
    enabled: !!tenantId && !!selectedStudent,
  });

  const statsQuery = useQuery({
    queryKey: ["kcpe-stats", tenantId, selectedStudent],
    queryFn: () => getKCPEStats(tenantId!, selectedStudent || undefined),
    enabled: !!tenantId,
  });

  const updateProgressMutation = useMutation({
    mutationFn: ({ moduleId, status }: { moduleId: string; status: "in_progress" | "completed" }) =>
      updateKCPEStudentProgress(tenantId!, selectedStudent, moduleId, {
        status,
        attempts: 1,
        time_spent_minutes: 0,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kcpe-progress"] });
      queryClient.invalidateQueries({ queryKey: ["kcpe-stats"] });
      toast.success("Progress updated");
    },
    onError: () => {
      toast.error("Failed to update progress");
    },
  });

  return {
    students: studentsQuery.data,
    modules: modulesQuery.data,
    studentProgress: progressQuery.data,
    stats: statsQuery.data,
    isLoading: modulesQuery.isLoading || studentsQuery.isLoading,
    error:
      modulesQuery.error || studentsQuery.error || progressQuery.error || statsQuery.error,
    updateProgressMutation,
  };
}
