import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { consentService, MessageChannel } from "@/lib/consents/consentService";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

export function useConsents() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["consents", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const channels: MessageChannel[] = ["in_app", "email", "sms", "whatsapp"];
      const results = await Promise.all(
        channels.map(async (channel) => ({
          channel,
          consented: await consentService.hasConsent(user.id, channel),
        }))
      );

      return results;
    },
    enabled: !!user?.id,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({
      channel,
      enabled,
    }: {
      channel: MessageChannel;
      enabled: boolean;
    }) => {
      if (!user?.id || !profile?.tenant_id) {
        toast.error("Please log in to manage consent preferences.");
        throw new Error("Authentication required");
      }

      if (enabled) {
        await consentService.grantConsent(
          user.id,
          profile.tenant_id,
          channel,
          "user_settings"
        );
      } else {
        await consentService.revokeConsent(user.id, channel);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["consents"] });
      toast.success("Preferences updated");
    },
    onError: (err) => {
      prodConsole.error("Error updating consent:", err);
      toast.error("Failed to update preferences. Please try again.");
    },
  });

  return {
    consents: query.data,
    isLoading: query.isLoading,
    error: query.error,
    toggleConsent: toggleMutation.mutate,
    isToggling: toggleMutation.isPending,
  };
}
