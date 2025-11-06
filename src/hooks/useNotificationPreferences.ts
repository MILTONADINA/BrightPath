import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  push: boolean;
  categories: {
    grades: boolean;
    fees: boolean;
    attendance: boolean;
    announcements: boolean;
  };
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: ["notification-preferences"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "notification_preferences")
        .eq("tenant_id", user.id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;

      return (data?.setting_value || {
        email: true,
        sms: false,
        whatsapp: false,
        push: true,
        categories: {
          grades: true,
          fees: true,
          attendance: true,
          announcements: true,
        },
      }) as NotificationPreferences;
    },
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (preferences: NotificationPreferences) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await (supabase as Record<string, unknown>)
        .from("system_settings")
        .upsert({
          setting_key: "notification_preferences",
          setting_value: preferences,
          tenant_id: user.id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      toast.success("Notification preferences updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });
}
