import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchStudentClubPage, fetchStudentClubs, createStudentClub, type StudentClub } from "@/lib/api/institution";
import { toast } from "sonner";

function useCreateClubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createStudentClub>[0]) => createStudentClub(input),
    onSuccess: async () => {
      toast.success("Club created successfully");
      await queryClient.invalidateQueries({ queryKey: ["student-clubs"] });
      await queryClient.invalidateQueries({ queryKey: ["student-club-page"] });
    },
    onError: (err: Error) => {
      toast.error(`Failed to create club: ${err.message}`);
    },
  });
}

export function useStudentClubs(tenantId?: string, category?: string) {
  const query = useQuery({
    queryKey: ["student-clubs", tenantId, category],
    queryFn: () =>
      fetchStudentClubs(
        category === "all" || !category ? undefined : (category as StudentClub["category"])
      ),
    enabled: !!tenantId,
  });
  const createMutation = useCreateClubMutation();

  return { ...query, createMutation };
}

export function useStudentClubPage(
  tenantId: string | undefined,
  filters: { category?: string; search?: string; page?: number; limit?: number },
) {
  const query = useQuery({
    queryKey: ["student-club-page", tenantId, filters],
    queryFn: () => fetchStudentClubPage({
      ...filters,
      category: filters.category === "all" || !filters.category
        ? undefined
        : filters.category as StudentClub["category"],
    }),
    enabled: !!tenantId,
  });
  const createMutation = useCreateClubMutation();
  return { ...query, createMutation };
}
