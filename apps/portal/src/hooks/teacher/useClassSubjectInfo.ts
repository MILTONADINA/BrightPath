import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";

export interface ClassSubjectInfo {
  className: string;
  subjectName: string;
  subjectCode: string;
}

export function useClassSubjectInfo(classId: string | null, subjectId: string | null) {
  return useQuery({
    queryKey: ["class-subject-info", classId, subjectId],
    queryFn: async (): Promise<ClassSubjectInfo | null> => {
      if (!classId || !subjectId) return null;
      // Use backend API for class and subject data
      const [classResult, subjectResult] = await Promise.all([
        backendApi.get(`/classes/${classId}`),
        backendApi.get(`/academic/subjects/${subjectId}`),
      ]);

      return {
        className: classResult.data?.name || "Unknown Class",
        subjectName: subjectResult.data?.name || "Unknown Subject",
        subjectCode: subjectResult.data?.code || "",
      };
    },
    enabled: !!classId && !!subjectId,
  });
}
