import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface UserSession {
  id: string;
  user_id: string;
  tenant_id?: string;
  ip_address?: string;
  user_agent?: string;
  device_info?: any;
  last_activity: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export function useUserSessions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["user-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_sessions" as any)
        .select("id, user_id, tenant_id, device_info, ip_address, user_agent, last_activity, created_at, revoked_at, expires_at")
        .is("revoked_at", null)
        .order("last_activity", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as UserSession[];
    },
  });

  const revokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      const { data, error } = await supabase
        .from("user_sessions" as any)
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", sessionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      toast({
        title: "Session Revoked",
        description: "The session has been successfully revoked",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error revoking session",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const revokeAllSessions = useMutation({
    mutationFn: async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("user_sessions" as any)
        .update({ revoked_at: new Date().toISOString() })
        .eq("user_id", user.user.id)
        .is("revoked_at", null);

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      toast({
        title: "All Sessions Revoked",
        description: "All active sessions have been terminated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error revoking sessions",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    sessions,
    isLoading,
    revokeSession: revokeSession.mutate,
    revokeAllSessions: revokeAllSessions.mutate,
  };
}
