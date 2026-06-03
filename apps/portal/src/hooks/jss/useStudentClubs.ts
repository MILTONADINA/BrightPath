import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchStudentClubs, createStudentClub, type StudentClub } from "@/lib/api/institution";
import { toast } from "sonner";

export function useStudentClubs(tenantId?: string, category?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["student-clubs", tenantId, category],
    queryFn: () =>
      fetchStudentClubs(
        category === "all" || !category ? undefined : (category as StudentClub["category"])
      ),
    enabled: !!tenantId,
  });

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createStudentClub>[0]) => createStudentClub(input),
    onSuccess: () => {
      toast.success("Club created successfully");
      queryClient.invalidateQueries({ queryKey: ["student-clubs"] });
    },
    onError: (err: Error) => {
      toast.error(`Failed to create club: ${err.message}`);
    },
  });

  return { ...query, createMutation };
}
