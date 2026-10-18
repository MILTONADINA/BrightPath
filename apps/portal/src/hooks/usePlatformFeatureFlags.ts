import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { featureFlags } from "@/lib/featureFlags";
import { useToast } from "@/hooks/useToast";

export function usePlatformFeatureFlags() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const query = useQuery({
    queryKey: ["platform-feature-flags"],
    queryFn: () => featureFlags.getAll(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) =>
      featureFlags.toggle(key, value),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-feature-flags"] });
      toast({
        title: "Feature flag updated",
        description: "The feature flag has been toggled successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to toggle feature flag: ${error}`,
        variant: "destructive",
      });
    },
  });

  return { ...query, toggleMutation };
}
