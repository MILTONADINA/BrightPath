import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchCareerExplorationActivities,
  createCareerExplorationActivity,
} from "@/lib/api/institution";
import { toast } from "sonner";

export function useCareerExploration(tenantId?: string) {
  const queryClient = useQueryClient();

  const activitiesQuery = useQuery({
    queryKey: ["career-activities", tenantId],
    queryFn: () => fetchCareerExplorationActivities(tenantId!),
    enabled: !!tenantId,
  });

  const upcomingActivitiesQuery = useQuery({
    queryKey: ["career-activities-upcoming", tenantId],
    queryFn: () => fetchCareerExplorationActivities(tenantId!, true),
    enabled: !!tenantId,
  });

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createCareerExplorationActivity>[1]) =>
      createCareerExplorationActivity(tenantId!, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["career-activities"] });
      toast.success("Activity created successfully");
    },
    onError: () => {
      toast.error("Failed to create activity");
    },
  });

  return {
    activities: activitiesQuery.data,
    upcomingActivities: upcomingActivitiesQuery.data,
    isLoading: activitiesQuery.isLoading || upcomingActivitiesQuery.isLoading,
    error: activitiesQuery.error || upcomingActivitiesQuery.error,
    createMutation,
  };
}
