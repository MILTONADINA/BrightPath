/**
 * Hook to manage active user sessions
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface UserSession {
  id: string;
  user_id: string;
  device_type: string;
  device_name: string;
  ip_address: string;
  user_agent: string;
  last_active: string;
  created_at: string;
  is_current: boolean;
  revoked_at: string | null;
  location_country: string | null;
  location_city: string | null;
}

export function useSessionManagement() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch active sessions
  const { data: sessions, isLoading } = useQuery({
    queryKey: ["user-sessions", user?.id],
    queryFn: async () => {
      if (!user?.id) {
        return [];
      }

      try {
        const { data, error } = await (supabase as Record<string, unknown>)
          .from("user_sessions")
          .select(`
            id,
            user_id,
            tenant_id,
            device_info,
            ip_address,
            user_agent,
            last_activity,
            created_at,
            revoked_at,
            expires_at
          `)
          .eq("user_id", user.id)
          .is("revoked_at", null)
          .order("last_activity", { ascending: false })
          .limit(50);

        if (error) {
          import('@/lib/production-logger').then(({ prodConsole }) => {
            prodConsole.warn('Sessions table not available:', error);
          });
          return [];
        }

        return ((data || []) as Array<{
          id: string;
          user_id: string;
          device_info?: { type?: string; name?: string; location?: { country?: string; city?: string } };
          ip_address?: string;
          user_agent?: string;
          last_activity: string;
          created_at: string;
          revoked_at: string | null;
        }>).map((s) => ({
          id: s.id,
          user_id: s.user_id,
          device_type: s.device_info?.type || 'Unknown',
          device_name: s.device_info?.name || 'Unknown Device',
          ip_address: s.ip_address || 'Unknown',
          user_agent: s.user_agent || '',
          last_active: s.last_activity,
          created_at: s.created_at,
          is_current: false, // Would need additional logic to determine
          revoked_at: s.revoked_at,
          location_country: s.device_info?.location?.country || null,
          location_city: s.device_info?.location?.city || null,
        })) as UserSession[];
      } catch (err) {
        import('@/lib/production-logger').then(({ prodConsole }) => {
          prodConsole.warn('Sessions query failed:', err);
        });
        return [];
      }
    },
    enabled: !!user?.id,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Revoke a specific session
  const revokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      try {
        const { data, error } = await (supabase as Record<string, unknown>).rpc('revoke_user_session', {
          p_session_id: sessionId,
          p_reason: 'User requested'
        });

        if (error) throw error;

        const result = typeof data === 'string' ? JSON.parse(data) : data;
        if (result && !result.success) {
          throw new Error(result.error || 'Failed to revoke session');
        }

        return result;
      } catch (err) {
        import('@/lib/production-logger').then(({ prodConsole }) => {
          prodConsole.warn('Session revocation not available:', err);
        });
        throw err;
      }
    },
    onSuccess: () => {
      toast.success("Session revoked successfully");
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to revoke session: ${error.message}`);
    },
  });

  // Revoke all other sessions
  const revokeAllOtherSessions = useMutation({
    mutationFn: async (currentSessionToken: string) => {
      try {
        const { data, error } = await (supabase as Record<string, unknown>).rpc('revoke_all_other_sessions', {
          p_current_session_token: currentSessionToken
        });

        if (error) throw error;

        const result = typeof data === 'string' ? JSON.parse(data) : data;
        if (result && !result.success) {
          throw new Error('Failed to revoke sessions');
        }

        return result;
      } catch (err) {
        import('@/lib/production-logger').then(({ prodConsole }) => {
          prodConsole.warn('Bulk session revocation not available:', err);
        });
        throw err;
      }
    },
    onSuccess: (result) => {
      toast.success(`Revoked ${result.revokedCount} session(s)`);
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to revoke sessions: ${error.message}`);
    },
  });

  return {
    sessions,
    isLoading,
    revokeSession,
    revokeAllOtherSessions,
  };
}
